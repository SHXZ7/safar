import type { ConversationMessage, TravelerProfileContext } from './agent-service.js';
import { findKeralaPlace } from './place-names.js';

export type TripIntakeField = 'destination' | 'origin' | 'duration' | 'travelWindow' | 'travelerCount' | 'budget';

export interface TripIntakeDetails {
  destination: string | null;
  origin: string | null;
  durationDays: number | null;
  travelWindow: string | null;
  travelerCount: number | null;
  budget: number | null;
  region: 'kerala' | 'himachal' | 'rajasthan' | 'other' | null;
}

export interface TripIntakeQuestion {
  field: TripIntakeField;
  text: string;
}

const destinations = [
  { name: 'Alappuzha, Kerala', region: 'kerala', aliases: ['alappuzha', 'alleppey', 'ആലപ്പുഴ'] },
  { name: 'Dharamshala, Himachal Pradesh', region: 'himachal', aliases: ['dharamshala', 'dharamsala', 'धर्मशाला'] },
  { name: 'Jaisalmer, Rajasthan', region: 'rajasthan', aliases: ['jaisalmer'] },
  { name: 'Munnar, Kerala', region: 'kerala', aliases: ['munnar', 'മുന്നാർ', 'मुन्‍नार', 'मुन्नार'] },
  { name: 'Wayanad, Kerala', region: 'kerala', aliases: ['wayanad', 'വയനാട്', 'वायनाड'] },
  { name: 'Varkala, Kerala', region: 'kerala', aliases: ['varkala', 'വർക്കല', 'वर्कला'] },
  { name: 'Manali, Himachal Pradesh', region: 'himachal', aliases: ['manali', 'मनाली'] },
  { name: 'Udaipur, Rajasthan', region: 'rajasthan', aliases: ['udaipur'] },
  { name: 'Jaipur, Rajasthan', region: 'rajasthan', aliases: ['jaipur'] },
  { name: 'Kasauli, Himachal Pradesh', region: 'himachal', aliases: ['kasauli'] },
  { name: 'Thekkady, Kerala', region: 'kerala', aliases: ['thekkady', 'തേക്കടി'] },
  { name: 'Shimla, Himachal Pradesh', region: 'himachal', aliases: ['shimla', 'शिमला'] },
  { name: 'Kasol, Himachal Pradesh', region: 'himachal', aliases: ['kasol'] },
  { name: 'Kochi, Kerala', region: 'kerala', aliases: ['kochi', 'cochin', 'കൊച്ചി', 'कोच्चि'] },
  { name: 'Kerala', region: 'kerala', aliases: ['kerala', 'കേരളം', 'केरल'] },
  { name: 'Himachal Pradesh', region: 'himachal', aliases: ['himachal', 'हिमाचल'] },
  { name: 'Rajasthan', region: 'rajasthan', aliases: ['rajasthan'] },
  { name: 'Goa', region: 'other', aliases: ['goa', 'गोवा'] },
] as const;

const numberWords: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
  एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5,
};

const monthNames: Record<string, string> = {
  january: 'January', jan: 'January', जनवरी: 'January',
  february: 'February', feb: 'February', फरवरी: 'February', फ़रवरी: 'February',
  march: 'March', mar: 'March', मार्च: 'March',
  april: 'April', apr: 'April', अप्रैल: 'April',
  may: 'May', मई: 'May',
  june: 'June', jun: 'June', जून: 'June',
  july: 'July', jul: 'July', जुलाई: 'July',
  august: 'August', aug: 'August', अगस्त: 'August',
  september: 'September', sep: 'September', sept: 'September', सितंबर: 'September', सितम्बर: 'September',
  october: 'October', oct: 'October', अक्टूबर: 'October', अक्तूबर: 'October',
  november: 'November', nov: 'November', नवंबर: 'November', नवम्बर: 'November',
  december: 'December', dec: 'December', दिसंबर: 'December', दिसम्बर: 'December',
};

function latestValue<T>(messages: ConversationMessage[], extract: (text: string) => T | null): T | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== 'user') continue;
    let text = message.content.toLowerCase().trim().replace(/[०-९]/g, (digit) => String('०१२३४५६७८९'.indexOf(digit)));
    const previous = messages[index - 1];
    const field = previous?.role === 'assistant'
      ? Object.values(questions).flatMap((copy) => Object.entries(copy)).find(([, question]) => question === previous.content)?.[0]
      : undefined;
    if (field === 'destination') text = `trip to ${text}`;
    if (field === 'origin') text = `from ${text}`;
    if (field === 'duration') text = `${text} days`;
    if (field === 'travelerCount') text = `${text} people`;
    if (field === 'budget') text = `budget ${text}`;
    const value = extract(text);
    if (value !== null) return value;
  }
  return null;
}

function matchDestination(text: string): { name: string; region: TripIntakeDetails['region'] } | null {
  const selected = text.match(/(?:^|\n)destination:\s*([^\n.!?]{2,180})/i)?.[1]?.trim();
  if (selected) return { name: selected.replace(/\b\w/g, letter => letter.toUpperCase()),
    region: /\bkerala\b/i.test(selected) ? 'kerala' : 'other' };
  const destinationText = text.replace(
    /\b(?:leaving from|starting from|from)\s+[a-z][a-z' -]{1,34}(?=\s+(?:to|under|on|in|for|with|budget|₹|rs\.?)\b|[,.!?]|$)/gi,
    ' '
  );
  let latestMatch: { name: string; region: TripIntakeDetails['region']; index: number } | null = null;
  for (const destination of destinations) {
    for (const alias of destination.aliases) {
      const index = destinationText.lastIndexOf(alias.toLowerCase());
      if (index > (latestMatch?.index ?? -1)) {
        latestMatch = { name: destination.name, region: destination.region, index };
      }
    }
  }
  // A town named alongside the state ("Aluva, Kerala") is the destination, not the whole state.
  if (latestMatch && latestMatch.name !== 'Kerala') return latestMatch;
  const local = findKeralaPlace(destinationText);
  if (local) return { name: `${local.name}, Kerala`, region: 'kerala' };
  if (latestMatch) return latestMatch;

  const match = destinationText.match(/\b(?:trip\s+to|travel\s+to|go\s+to|going\s+to|visit|explore|in|to)\s+([a-z][a-z' -]{1,34})/i);
  const candidate = match?.[1]
    ?.split(/\b(?:for|from|under|within|with|on|during|next|this|in|budget|around|people|travelers?|travellers?|days?|day|din|month|months|week|weeks?|₹|rs\.?)\b/i)[0]
    ?.trim()
    // "I want to go to Aluva" names Aluva, not "go to Aluva".
    .replace(/^(?:(?:go|travel|going|a trip|trip)\s+to\s+|(?:visit|explore|see)\s+)+/i, '')
    .replace(/\s+district$/i, '')
    .replace(/\s+/g, ' ');
  if (!candidate || /^(january|february|march|april|may|june|july|august|september|october|november|december|spring|summer|monsoon|winter|flexible|travel|go|going|visit|explore|see|plan|a trip|trip)$/i.test(candidate)) {
    return null;
  }
  return { name: candidate.replace(/\b\w/g, (letter) => letter.toUpperCase()), region: 'other' };
}

function matchOrigin(text: string): string | null {
  const englishMatch = text.match(/\b(?:leaving from|starting from|from)\s+([a-z][a-z' -]{1,34})/i);
  const hindiMatch = text.match(/([\u0900-\u097f][\u0900-\u097f\s]{1,30})\s+से/);
  const candidate = (englishMatch?.[1] || hindiMatch?.[1])
    ?.split(/\b(?:for|under|within|with|on|during|next|this|in|budget|around|people|travelers?|travellers?|days?|day|din|month|months|week|weeks?|₹|rs\.?)\b/i)[0]
    ?.trim()
    .replace(/\s+/g, ' ');
  return candidate ? candidate.replace(/\b\w/g, (letter) => letter.toUpperCase()) : null;
}

function numberValue(value: string): number {
  return Number(value) || numberWords[value.toLowerCase()] || 0;
}

function matchDuration(text: string): number | null {
  if (/\blong\s+weekend\b/.test(text)) return 3;
  if (/\bweekend\b/.test(text)) return 2;
  const match = text.match(/(?:^|\s)(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|chaar|paanch|panch|एक|दो|तीन|चार|पांच|पाँच)\s*(?:days?|din|दिन)(?=\s|$|[.,!?])/i);
  const count = match ? numberValue(match[1] || '') : 0;
  return count > 0 && count <= 30 ? count : null;
}

function matchTravelWindow(text: string): string | null {
  if (/\b(?:flexible|anytime|any time|no fixed dates?|not sure|undecided)\b|(?:कोई भी|लचीला|तय नहीं|पता नहीं)/i.test(text)) {
    return 'Flexible dates';
  }
  const monthPattern = new RegExp(`\\b(${Object.keys(monthNames).filter((name) => /^[a-z]+$/.test(name)).join('|')})\\b|(${Object.keys(monthNames).filter((name) => /[^a-z]/i.test(name)).join('|')})`, 'i');
  const monthMatch = text.match(monthPattern);
  if (monthMatch) return monthNames[(monthMatch[1] || monthMatch[2] || '').toLowerCase()] || null;
  const seasonMatch = text.match(/\b(spring|summer|monsoon|winter|next month|this month|next week|this weekend)\b/i);
  if (seasonMatch) return seasonMatch[0].replace(/\b\w/g, (letter) => letter.toUpperCase());
  const dateMatch = text.match(/\b(?:\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}(?:st|nd|rd|th)?\s+to\s+\d{1,2}(?:st|nd|rd|th)?)\b/i);
  return dateMatch?.[0] || null;
}

function matchTravelerCount(text: string): number | null {
  if (/\b(?:solo|alone|by myself|just me|only me)\b|(?:अकेले|अकेला|अकेली)/i.test(text)) return 1;
  if (/\bcouple\b/.test(text)) return 2;
  const match = text.match(/(?:^|\s)(?:family\s+of\s+|party\s+of\s+|we(?:'re|\s+are)\s+)?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|chaar|paanch|panch|एक|दो|तीन|चार|पांच|पाँच)\s*(?:people|persons?|travelers?|travellers?|adults?|of us|log|jana|जन|लोग)(?=\s|$|[.,!?])/i);
  const count = match ? numberValue(match[1] || '') : 0;
  return count > 0 && count <= 20 ? count : null;
}

function matchBudget(text: string): number | null {
  const match = text.match(/(?:₹\s*|rs\.?\s*|rupees?\s*|budget(?:\s+(?:of|is|around|under))?\s*|under\s+(?:₹\s*)?)(\d[\d,]*(?:\.\d+)?)\s*(k)?|\b(\d+(?:\.\d+)?)\s*k\b/i);
  const rawAmount = match?.[1] || match?.[3];
  if (!rawAmount) return null;
  const amount = Number(rawAmount.replace(/,/g, '')) * (match?.[2] || match?.[3] ? 1000 : 1);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : null;
}

export function extractTripIntakeDetails(
  messages: ConversationMessage[],
  context?: Pick<TravelerProfileContext, 'homeCity' | 'defaultBudget'>
): TripIntakeDetails {
  const destinationMatch = latestValue(messages, matchDestination);
  return {
    destination: destinationMatch?.name || null,
    origin: latestValue(messages, matchOrigin) || context?.homeCity.trim() || null,
    durationDays: latestValue(messages, matchDuration),
    travelWindow: latestValue(messages, matchTravelWindow),
    travelerCount: latestValue(messages, matchTravelerCount),
    budget: latestValue(messages, matchBudget) || (context?.defaultBudget && context.defaultBudget > 0 ? context.defaultBudget : null),
    region: destinationMatch?.region || null,
  };
}

const questions = {
  'en-IN': {
    destination: 'Where would you like to go? A city or region is fine.',
    origin: 'Which city will you be leaving from?',
    duration: 'How many days should I plan for?',
    travelWindow: 'When are you hoping to travel? A month or season is enough; say “flexible” if you are unsure.',
    travelerCount: 'How many people are travelling? You can say “solo” if it is just you.',
    budget: 'What total budget should I plan around?',
  },
  'hi-IN': {
    destination: 'आप कहाँ जाना चाहते हैं? शहर या क्षेत्र बता सकते हैं।',
    origin: 'आप किस शहर से निकलेंगे?',
    duration: 'कितने दिनों की यात्रा प्लान करूँ?',
    travelWindow: 'आप कब जाना चाहेंगे? महीना या मौसम बता दें; तय नहीं है तो “flexible” कहें।',
    travelerCount: 'कितने लोग यात्रा करेंगे? अकेले हों तो “solo” कहें।',
    budget: 'कुल बजट कितना रखें?',
  },
  'en-hi': {
    destination: 'Aap kahan jana chahte hain? City ya region bata dijiye.',
    origin: 'Aap kis city se nikalenge?',
    duration: 'Kitne din ka trip plan karun?',
    travelWindow: 'Kab travel karna hai? Month ya season bata dijiye; sure nahi hain to “flexible” keh sakte hain.',
    travelerCount: 'Kitne log travel karenge? Sirf aap hain to “solo” bol dijiye.',
    budget: 'Total budget kitna rakhein?',
  },
} as const;

export function getNextTripIntakeQuestion(
  messages: ConversationMessage[],
  context?: TravelerProfileContext
): TripIntakeQuestion | null {
  const details = extractTripIntakeDetails(messages, context);
  const field: TripIntakeField | null =
    !details.destination ? 'destination'
      : !details.origin ? 'origin'
        : !details.durationDays ? 'duration'
          : !details.travelWindow ? 'travelWindow'
            : !details.travelerCount ? 'travelerCount'
              : !details.budget ? 'budget'
                : null;
  if (!field) return null;
  const language = context?.voiceSettings.language || 'en-IN';
  return { field, text: questions[language][field] };
}

export function formatTripDuration(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

export function formatTripBudget(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

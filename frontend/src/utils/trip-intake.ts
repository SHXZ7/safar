import type { VoiceLanguage } from './profile-settings';
import type { TripPlanResult } from './plan-diff';

export interface TripIntakeMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface TripIntakeContext {
  homeCity: string;
  defaultBudget: number;
  language: VoiceLanguage;
}

export type TripIntakeField =
  | 'destination'
  | 'origin'
  | 'duration'
  | 'travelWindow'
  | 'travelerCount'
  | 'budget';

export interface TripIntakeDetails {
  destination: string | null;
  origin: string | null;
  durationDays: number | null;
  travelWindow: string | null;
  travelerCount: number | null;
  budget: number | null;
}

export interface TripIntakeQuestion {
  field: TripIntakeField;
  text: string;
}

const destinations = [
  { name: 'Alappuzha', aliases: ['alappuzha', 'alleppey', 'ആലപ്പുഴ'] },
  { name: 'Dharamshala', aliases: ['dharamshala', 'dharamsala', 'ധർമ്മശാല'] },
  { name: 'Jaisalmer', aliases: ['jaisalmer', 'ജയ്സൽമീർ'] },
  { name: 'Munnar', aliases: ['munnar', 'മുന്നാർ', 'മുന്നാര്'] },
  { name: 'Wayanad', aliases: ['wayanad', 'വയനാട്'] },
  { name: 'Varkala', aliases: ['varkala', 'വർക്കല'] },
  { name: 'Manali', aliases: ['manali', 'മണാലി'] },
  { name: 'Udaipur', aliases: ['udaipur', 'ഉദയ്പൂർ'] },
  { name: 'Jaipur', aliases: ['jaipur', 'ജയ്പൂർ'] },
  { name: 'Kasauli', aliases: ['kasauli', 'കസൗലി'] },
  { name: 'Thekkady', aliases: ['thekkady', 'തേക്കടി'] },
  { name: 'Shimla', aliases: ['shimla', 'ഷിംല'] },
  { name: 'Kasol', aliases: ['kasol', 'കസോൾ'] },
  { name: 'Kochi', aliases: ['kochi', 'cochin', 'കൊച്ചി'] },
  { name: 'Kerala', aliases: ['kerala', 'കേരളം'] },
  { name: 'Himachal', aliases: ['himachal', 'ഹിമാചൽ'] },
  { name: 'Rajasthan', aliases: ['rajasthan', 'രാജസ്ഥാൻ'] },
  { name: 'Goa', aliases: ['goa', 'ഗോവ'] },
  { name: 'Panaji', aliases: ['panaji', 'പണജി'] },
] as const;

const numberWords: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
};

const questionCopy: Record<VoiceLanguage, Record<TripIntakeField, string>> = {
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
    budget: 'कुल बजट कितना रखें? चाहें तो अपना सेव किया हुआ बजट इस्तेमाल कर सकते हैं।',
  },
  'en-hi': {
    destination: 'Aap kahan jana chahte hain? City ya region bata dijiye.',
    origin: 'Aap kis city se nikalenge?',
    duration: 'Kitne din ka trip plan karun?',
    travelWindow: 'Kab travel karna hai? Month ya season bata dijiye; sure nahi hain to “flexible” keh sakte hain.',
    travelerCount: 'Kitne log travel karenge? Sirf aap hain to “solo” bol dijiye.',
    budget: 'Total budget kitna rakhein? Chahein to saved default use kar sakte hain.',
  },
};

function matchDestination(text: string): string | null {
  const selected = text.match(/(?:^|\n)destination:\s*([^\n.!?]{2,180})/i)?.[1]?.trim();
  if (selected) return selected.replace(/\b\w/g, letter => letter.toUpperCase());
  text = text.replace(/\bfrom\s+[a-z][a-z' -]*?(?=\s+(?:to|for|in|under|with|budget)\b|[,!?]|$)/gi, ' ');
  for (const destination of destinations) {
    if (destination.aliases.some((alias) => text.includes(alias))) {
      return destination.name;
    }
  }

  const match = text.match(
    /\b(?:trip\s+to|travel\s+to|go\s+to|going\s+to|visit|explore|in|to)\s+([a-z][a-z' -]{1,34})/i
  );
  const candidate = match?.[1]
    ?.split(/\b(?:for|from|under|within|with|on|during|next|this|in|budget|around|people|travelers?|travellers?|days?|day|din|month|months|week|weeks?|₹|rs\.?)\b/i)[0]
    ?.trim()
    // "I want to go to Aluva" names Aluva, not "go to Aluva".
    .replace(/^(?:(?:go|travel|going|a trip|trip)\s+to\s+|(?:visit|explore|see)\s+)+/i, '')
    .replace(/\s+district$/i, '')
    .replace(/\s+/g, ' ');
  if (!candidate || /^(october|november|december|january|february|march|april|may|june|july|august|september|summer|winter|monsoon|spring|flexible|travel|go|going|visit|explore|see|plan|a trip|trip)$/i.test(candidate)) {
    return null;
  }
  return candidate.length > 1 ? candidate.replace(/\b\w/g, (letter) => letter.toUpperCase()) : null;
}

function matchOrigin(text: string, homeCity: string): string | null {
  const match = text.match(/\b(?:from|starting from|leaving from)\s+([a-z][a-z' -]{1,34})/i);
  const candidate = match?.[1]
    ?.split(/\b(?:for|under|within|with|on|during|next|this|in|budget|around|people|travelers?|travellers?|days?|day|din|month|months|week|weeks?|₹|rs\.?)\b/i)[0]
    ?.trim()
    .replace(/\s+/g, ' ');
  if (candidate) return candidate.replace(/\b\w/g, (letter) => letter.toUpperCase());
  return homeCity.trim() || null;
}

function matchDuration(text: string): number | null {
  if (/\b(?:long\s+)?weekend\b/.test(text)) return /\blong\s+weekend\b/.test(text) ? 3 : 2;
  const match = text.match(/(?:^|\s)(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|chaar|paanch|panch|एक|दो|तीन|चार|पांच|पाँच)\s*(?:days?|din|दिन)(?=\s|$|[.,!?])/i);
  if (!match) return null;
  const count = Number(match[1]) || numberWords[match[1].toLowerCase()];
  return count && count > 0 && count <= 30 ? count : null;
}

function matchTravelWindow(text: string): string | null {
  if (/\b(?:flexible|anytime|any time|no fixed dates?|not sure|undecided)\b|(?:कोई भी|लचीला|तय नहीं|पता नहीं)/.test(text)) {
    return 'Flexible dates';
  }

  const timePattern =
    /\b(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|spring|summer|monsoon|winter|next month|this month|next week|this weekend|winter break|summer break)\b|(?:जनवरी|फ़रवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|अक्तूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर)/i;
  const match = text.match(timePattern);
  if (match) {
    const hindiMonthNames: Record<string, string> = {
      जनवरी: 'January',
      'फ़रवरी': 'February',
      फरवरी: 'February',
      मार्च: 'March',
      अप्रैल: 'April',
      मई: 'May',
      जून: 'June',
      जुलाई: 'July',
      अगस्त: 'August',
      सितंबर: 'September',
      सितम्बर: 'September',
      अक्टूबर: 'October',
      अक्तूबर: 'October',
      नवंबर: 'November',
      नवम्बर: 'November',
      दिसंबर: 'December',
      दिसम्बर: 'December',
    };
    return hindiMonthNames[match[0]] || match[0].replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  const dateMatch = text.match(/\b(?:\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}(?:st|nd|rd|th)?\s+to\s+\d{1,2}(?:st|nd|rd|th)?)\b/i);
  return dateMatch?.[0] || null;
}

function matchTravelerCount(text: string): number | null {
  if (/\b(?:solo|alone|by myself|just me|only me)\b|(?:अकेले|अकेला|अकेली)/.test(text)) return 1;
  if (/\bcouple\b/.test(text)) return 2;

  const match = text.match(
    /(?:^|\s)(?:family\s+of\s+|party\s+of\s+|we(?:'re|\s+are)\s+)?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|chaar|paanch|panch|एक|दो|तीन|चार|पांच|पाँच)\s*(?:people|persons?|travelers?|travellers?|adults?|of us|log|jana|जन|लोग)(?=\s|$|[.,!?])/i
  );
  if (!match) return null;
  const count = Number(match[1]) || numberWords[match[1].toLowerCase()];
  return count && count > 0 && count <= 20 ? count : null;
}

function matchBudget(text: string): number | null {
  const currencyMatch = text.match(
    /(?:₹\s*|rs\.?\s*|rupees?\s*|budget(?:\s+(?:of|is|around|under))?\s*|under\s+)(\d[\d,]*(?:\.\d+)?)\s*(k)?/i
  );
  const shortMatch = text.match(/\b(\d+(?:\.\d+)?)\s*k\b/i);
  const match = currencyMatch || shortMatch;
  if (!match) return null;
  const amount = Number(match[1].replace(/,/g, '')) * (match[2] ? 1000 : 1);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : null;
}

export function extractTripIntakeDetails(
  messages: TripIntakeMessage[],
  context: Pick<TripIntakeContext, 'homeCity' | 'defaultBudget'>
): TripIntakeDetails {
  const details: TripIntakeDetails = {
    destination: null, origin: context.homeCity.trim() || null, durationDays: null,
    travelWindow: null, travelerCount: null, budget: context.defaultBudget > 0 ? context.defaultBudget : null,
  };
  messages.forEach((message, index) => {
    if (message.role !== 'user') return;
    let text = message.content.toLowerCase().trim().replace(/[०-९]/g, (digit) => String('०१२३४५६७८९'.indexOf(digit)));
    const previous = messages[index - 1];
    const field = previous?.role === 'assistant'
      ? Object.values(questionCopy).flatMap((copy) => Object.entries(copy)).find(([, question]) => question === previous.content)?.[0]
      : undefined;
    if (field === 'destination') text = `trip to ${text}`;
    if (field === 'origin') text = `from ${text}`;
    if (field === 'duration') text = `${text} days`;
    if (field === 'travelerCount') text = `${text} people`;
    if (field === 'budget') text = `budget ${text}`;
    details.destination = matchDestination(text) || details.destination;
    details.origin = matchOrigin(text, '') || details.origin;
    details.durationDays = matchDuration(text) || details.durationDays;
    details.travelWindow = matchTravelWindow(text) || details.travelWindow;
    details.travelerCount = matchTravelerCount(text) || details.travelerCount;
    details.budget = matchBudget(text) || details.budget;
  });
  return details;
}

export function getTripIntakeQuestion(field: TripIntakeField, language: VoiceLanguage): TripIntakeQuestion {
  return { field, text: questionCopy[language][field] };
}

export function getNextTripIntakeQuestion(
  messages: TripIntakeMessage[],
  context: TripIntakeContext
): TripIntakeQuestion | null {
  const details = extractTripIntakeDetails(messages, context);
  const missingField: TripIntakeField | null =
    !details.destination
      ? 'destination'
      : !details.origin
        ? 'origin'
        : !details.durationDays
          ? 'duration'
          : !details.travelWindow
            ? 'travelWindow'
            : !details.travelerCount
              ? 'travelerCount'
              : !details.budget
                ? 'budget'
                : null;

  return missingField
    ? getTripIntakeQuestion(missingField, context.language)
    : null;
}

export function applyTripIntakeToPlan(
  plan: TripPlanResult,
  details: TripIntakeDetails
): TripPlanResult {
  const durationDays = details.durationDays ?? plan.durationDays;
  const budget = details.budget ?? plan.budgetEstimated;

  return {
    ...plan,
    destination: details.destination || plan.destination,
    origin: details.origin || plan.origin,
    duration: details.durationDays ? `${durationDays} ${durationDays === 1 ? 'day' : 'days'}` : plan.duration,
    durationDays,
    travelWindow: details.travelWindow || plan.travelWindow,
    travelerCount: details.travelerCount ?? plan.travelerCount,
    budget: budget ? `₹${budget.toLocaleString('en-IN')}` : plan.budget,
    budgetEstimated: budget || plan.budgetEstimated,
  };
}

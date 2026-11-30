import type { VoiceLanguage } from './profile-settings';
import type { TripIntakeDetails, TripIntakeField } from './trip-intake';

const copy: Record<string, readonly [string, string]> = {
  'Trip assistant': ['यात्रा साथी', 'Trip saathi'],
  'Let’s shape your trip.': ['आपकी यात्रा का प्लान बनाएं।', 'Aapki trip ka plan banayein.'],
  'Let’s find your next story.': ['आपकी अगली यात्रा की शुरुआत।', 'Aapki agli trip ki shuruaat.'],
  'Tell me a place, or the kind of break you need.': ['कोई जगह बताएं या कैसी यात्रा का मन है।', 'Koi jagah batayein ya kaisi trip ka mann hai.'],
  'A little more about your trip.': ['आपकी यात्रा के बारे में थोड़ा और।', 'Aapki trip ke baare mein thoda aur.'],
  'One detail at a time. Your answers stay together.': ['एक बार में एक सवाल। आपके जवाब साथ रहेंगे।', 'Ek baar mein ek sawaal. Aapke jawaab saath rahenge.'],
  'YOUR TRIP SO FAR': ['अब तक आपकी यात्रा', 'AB TAK AAPKI TRIP'],
  'Tap a detail to change it': ['बदलने के लिए जानकारी पर टैप करें', 'Badalne ke liye detail par tap karein'],
  'ONE MORE THING': ['एक और सवाल', 'EK AUR SAWAAL'],
  'Speak, type, or choose an answer below.': ['बोलें, लिखें या नीचे जवाब चुनें।', 'Bolein, likhein ya neeche jawaab chunein.'],
  'YOUR LATEST REPLY': ['आपका पिछला जवाब', 'AAPKA PICHHLA JAWAAB'],
  'Listening…': ['सुन रहे हैं…', 'Sun rahe hain…'],
  'Tap stop when you’re done.': ['बोलने के बाद रोकें पर टैप करें।', 'Bolne ke baad rokein par tap karein.'],
  'Your words will appear after transcription.': ['आवाज़ समझने के बाद आपके शब्द दिखेंगे।', 'Awaaz samajhne ke baad aapke shabd dikheinge.'],
  'Understanding your reply…': ['आपका जवाब समझ रहे हैं…', 'Aapka jawaab samajh rahe hain…'],
  'Creating your itinerary…': ['आपका यात्रा प्लान बन रहा है…', 'Aapka trip plan ban raha hai…'],
  'Opening microphone…': ['माइक्रोफ़ोन खोल रहे हैं…', 'Microphone khol rahe hain…'],
  'Tap to speak': ['बोलने के लिए टैप करें', 'Bolne ke liye tap karein'],
  'Back': ['वापस', 'Wapas'], 'Type': ['लिखें', 'Likhein'], 'Voice': ['बोलें', 'Bolein'],
  'Stop': ['रोकें', 'Rokein'], 'Cancel': ['रद्द करें', 'Cancel'],
  'Send reply →': ['जवाब भेजें →', 'Jawaab bhejein →'],
  'Your reply…': ['आपका जवाब…', 'Aapka jawaab…'],
  'Your trip idea…': ['आपकी यात्रा का ख़याल…', 'Aapki trip ka idea…'],
  'A QUICK EXAMPLE': ['एक छोटा उदाहरण', 'EK CHHOTA EXAMPLE'],
  '“A quiet weekend in Munnar, with good food and nature.”': ['“मुन्नार में शांत वीकेंड, अच्छा खाना और प्रकृति।”', '“Munnar mein shaant weekend, accha khana aur nature.”'],
  'LET’S TRY THAT AGAIN': ['फिर कोशिश करें', 'PHIR TRY KAREIN'],
  'Retry': ['फिर कोशिश करें', 'Phir try karein'],
  'Microphone permission is needed. Allow access in your device settings, or type your reply.': ['माइक्रोफ़ोन की अनुमति चाहिए। डिवाइस सेटिंग में अनुमति दें या जवाब लिखें।', 'Microphone ki permission chahiye. Device settings mein allow karein ya jawaab likhein.'],
  'No speech was captured. Try speaking again, or type your reply.': ['आवाज़ सुनाई नहीं दी। फिर बोलें या जवाब लिखें।', 'Awaaz sunai nahi di. Phir bolein ya jawaab likhein.'],
  'The microphone couldn’t start. Try again, or type your reply.': ['माइक्रोफ़ोन शुरू नहीं हुआ। फिर कोशिश करें या जवाब लिखें।', 'Microphone shuru nahi hua. Phir try karein ya jawaab likhein.'],
  'We couldn’t understand that recording. Check your connection and try again, or type your reply.': ['रिकॉर्डिंग समझ नहीं आई। कनेक्शन जाँचकर फिर कोशिश करें या जवाब लिखें।', 'Recording samajh nahi aayi. Connection check karke phir try karein ya jawaab likhein.'],
  'The planner couldn’t connect. Your answers are still here.': ['प्लानर से कनेक्ट नहीं हुआ। आपके जवाब यहीं हैं।', 'Planner se connect nahi hua. Aapke jawaab yahin hain.'],
  'Request cancelled. Your answers are still here.': ['अनुरोध रद्द हुआ। आपके जवाब यहीं हैं।', 'Request cancel hui. Aapke jawaab yahin hain.'],
  'Destination': ['जगह', 'Jagah'], 'From': ['शुरुआत', 'Shuruaat'],
  'Duration': ['अवधि', 'Duration'], 'When': ['कब', 'Kab'],
  'Travelers': ['यात्री', 'Log'], 'Budget': ['बजट', 'Budget'],
  '1 day': ['1 दिन', '1 din'], '3 days': ['3 दिन', '3 din'], '5 days': ['5 दिन', '5 din'],
  '{count} days': ['{count} दिन', '{count} din'],
  'Solo': ['अकेले', 'Akele'], '2 people': ['2 लोग', '2 log'], '4 people': ['4 लोग', '4 log'],
  '{count} people': ['{count} लोग', '{count} log'],
  'Flexible': ['तय नहीं', 'Tay nahi'], 'Flexible dates': ['तारीख़ तय नहीं', 'Dates tay nahi'],
  'Next month': ['अगले महीने', 'Agle mahine'],
  'Profile is loading. Please wait before replying.': ['प्रोफ़ाइल लोड हो रही है। जवाब देने से पहले रुकें।', 'Profile load ho rahi hai. Jawaab dene se pehle rukein.'],
};

export function voiceText(language: string, text: string, values: Record<string, string | number> = {}): string {
  const translated = copy[text]?.[language === 'hi-IN' ? 0 : 1];
  const template = language === 'en-IN' ? text : translated || text;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
}

export function getVoiceReplyOptions(field: TripIntakeField | null, language: VoiceLanguage) {
  const options: Partial<Record<TripIntakeField, string[]>> = {
    duration: ['1 day', '3 days', '5 days'],
    travelWindow: ['Flexible', 'Next month'],
    travelerCount: ['Solo', '2 people', '4 people'],
    budget: ['₹5,000', '₹10,000', '₹20,000'],
  };
  return (field ? options[field] || [] : []).map(value => ({ value, label: voiceText(language, value) }));
}

export function getVoiceDetailChips(details: TripIntakeDetails, language: VoiceLanguage) {
  const t = (text: string, values?: Record<string, string | number>) => voiceText(language, text, values);
  const entries: { field: TripIntakeField; label: string; value: string | null }[] = [
    { field: 'destination', label: t('Destination'), value: details.destination },
    { field: 'origin', label: t('From'), value: details.origin },
    { field: 'duration', label: t('Duration'), value: details.durationDays ? details.durationDays === 1 ? t('1 day') : t('{count} days', { count: details.durationDays }) : null },
    { field: 'travelWindow', label: t('When'), value: details.travelWindow ? t(details.travelWindow) : null },
    { field: 'travelerCount', label: t('Travelers'), value: details.travelerCount ? details.travelerCount === 1 ? t('Solo') : t('{count} people', { count: details.travelerCount }) : null },
    { field: 'budget', label: t('Budget'), value: details.budget ? `₹${details.budget.toLocaleString('en-IN')}` : null },
  ];
  return entries.filter((entry): entry is typeof entry & { value: string } => entry.value !== null);
}

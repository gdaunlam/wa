import { WhatsappError } from "../Error";

const PHONENUMBER_MCC: { [key: string]: string } = {
  '1': 'US,CA',
  '7': 'RU',
  '20': 'EG', '27': 'ZA', '30': 'EG', '31': 'NL', '32': 'BE', '33': 'FR', '34': 'ES', '36': 'HU', '39': 'IT',
  '40': 'RO', '41': 'CH', '43': 'AT', '44': 'GB', '45': 'DK', '46': 'SE', '47': 'NO', '48': 'PL', '49': 'DE',
  '51': 'PE', '52': 'MX', '53': 'CU', '54': 'AR', '55': 'BR', '56': 'CL', '57': 'CO', '58': 'VE',
  '60': 'MY', '61': 'AU', '62': 'ID', '63': 'PH', '64': 'NZ', '65': 'SG', '66': 'TH',
  '81': 'JP', '82': 'KR', '84': 'VN', '86': 'CN', '91': 'IN', '92': 'PK', '93': 'AF',
  '94': 'LK', '95': 'MM', '98': 'IR',
};

const isPhoneNumberValidCountry = (phone: string) => {
  return Object.keys(PHONENUMBER_MCC).some((key) => {
    return phone.startsWith(key);
  });
};

export const phoneToJid = ({
  to,
  isGroup = false,
}: {
  to: string | number;
  isGroup?: boolean;
}): string => {
  if (!to) throw new WhatsappError('parameter "to" is required');
  let number = to.toString().replace(/\s|\+/g, "");

  if (number.includes("@")) {
    return number;
  }

  // Pattern group JID: // 1234567890-1234567890 = group JID
  const isGroupJidFormat = isGroup && /^\d+-\d+$/.test(number);

  // if not JID group, remove any (-) minus characters
  if (!isGroupJidFormat) {
    number = number.replace(/-/g, "");
  }

  // Add suffix if not exists
  if (isGroup) {
    if (!number.endsWith("@g.us")) number = number + "@g.us";
  } else {
    // remove any spaces or plus characters
    // remove all unnecessary logic code and make it look efficient
    number = number.replace(/\s|\+/gim, "");
    if (!number.endsWith("@s.whatsapp.net"))
      number = number + "@s.whatsapp.net";
  }

  return number;
};

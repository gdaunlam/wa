import { BufferJSON } from "baileys";

export const stringToJsonBufferParser = (str: string) => {
  try {
    return JSON.parse(str, BufferJSON.reviver);
  } catch {
    return null;
  }
};

export const jsonBufferToStringParser = (obj: unknown) => {
  try {
    return JSON.stringify(obj, BufferJSON.replacer);
  } catch {
    return null;
  }
};
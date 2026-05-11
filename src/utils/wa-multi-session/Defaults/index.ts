export abstract class CREDENTIALS {
  static DIR_NAME: string = "wa_credentials";
  static DATABASE_NAME: string = "database.db";
  static PREFIX: string = "_credentials";
}

export abstract class Messages {
  static sessionAlreadyExist = (): string =>
    `Session is already connected`;

  static sessionNotFound = (): string =>
    `Session not found`;

  static sessionNotReady = (): string =>
    `Session not ready`;

  static paremetersRequired = (props: string[] | string) =>
    `Parameter ${
      typeof props == "string"
        ? props
        : props instanceof Array
        ? props.join(", ")
        : ""
    } is required`;

  static adapterNotProvided = (): string =>
    `Adapter instance is required in SessionManager constructor`;
}
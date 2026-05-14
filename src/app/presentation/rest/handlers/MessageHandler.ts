import { Request, Response } from 'express';

export async function sendTextHandler(req: Request, res: Response) {
  const { to, text, isGroup } = req.body as { to: string; text: string; isGroup?: boolean };

  if (!to || !text) {
    res.status(400).json({ error: 'Missing "to" or "text"' });
    return;
  }

  try {
    const result = await res.locals.deps.sender.sendText({ to, text, isGroup });
    res.json({ success: true, messageId: result?.key?.id });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}

export async function sendImageHandler(req: Request, res: Response) {
  const { to, media, text, isGroup } = req.body as { to: string; media: string; text?: string; isGroup?: boolean };

  if (!to || !media) {
    res.status(400).json({ error: 'Missing "to" or "media"' });
    return;
  }

  try {
    const result = await res.locals.deps.sender.sendImage({ to, media, text, isGroup });
    res.json({ success: true, messageId: result?.key?.id });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}

export async function sendVideoHandler(req: Request, res: Response) {
  const { to, media, text, isGroup } = req.body as { to: string; media: string; text?: string; isGroup?: boolean };

  if (!to || !media) {
    res.status(400).json({ error: 'Missing "to" or "media"' });
    return;
  }

  try {
    const result = await res.locals.deps.sender.sendVideo({ to, media, text, isGroup });
    res.json({ success: true, messageId: result?.key?.id });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}

export async function sendDocumentHandler(req: Request, res: Response) {
  const { to, media, filename, text, isGroup } = req.body as { to: string; media: string; filename: string; text?: string; isGroup?: boolean };

  if (!to || !media || !filename) {
    res.status(400).json({ error: 'Missing "to", "media" or "filename"' });
    return;
  }

  try {
    const result = await res.locals.deps.sender.sendDocument({ to, media, filename, text, isGroup });
    res.json({ success: true, messageId: result?.key?.id });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}

export async function sendAudioHandler(req: Request, res: Response) {
  const { to, media, asVoiceNote, isGroup } = req.body as { to: string; media: string; asVoiceNote?: boolean; isGroup?: boolean };

  if (!to || !media) {
    res.status(400).json({ error: 'Missing "to" or "media"' });
    return;
  }

  try {
    const result = await res.locals.deps.sender.sendAudio({ to, media, asVoiceNote, isGroup });
    res.json({ success: true, messageId: result?.key?.id });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}

export async function sendStickerHandler(req: Request, res: Response) {
  const { to, media, isGroup } = req.body as { to: string; media: string; isGroup?: boolean };

  if (!to || !media) {
    res.status(400).json({ error: 'Missing "to" or "media"' });
    return;
  }

  try {
    const result = await res.locals.deps.sender.sendSticker({ to, media, isGroup });
    res.json({ success: true, messageId: result?.key?.id });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}

export async function sendPollHandler(req: Request, res: Response) {
  const { to, name, values, selectableCount, isGroup } = req.body as { to: string; name: string; values: string[]; selectableCount?: number; isGroup?: boolean };

  if (!to || !name || !values?.length) {
    res.status(400).json({ error: 'Missing "to", "name" or "values"' });
    return;
  }

  try {
    const result = await res.locals.deps.sender.sendPoll({ to, isGroup, poll: { name, values, selectableCount } });
    res.json({ success: true, messageId: result?.key?.id });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}

export async function startTypingHandler(req: Request, res: Response) {
  const { to, isGroup } = req.body as { to: string; isGroup?: boolean };

  if (!to) {
    res.status(400).json({ error: 'Missing "to"' });
    return;
  }

  try {
    await res.locals.deps.sender.startTypingIndicator({ to, isGroup, duration: 0 });
    res.json({ success: true });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}

export async function stopTypingHandler(req: Request, res: Response) {
  const { to, isGroup } = req.body as { to: string; isGroup?: boolean };

  if (!to) {
    res.status(400).json({ error: 'Missing "to"' });
    return;
  }

  try {
    await res.locals.deps.sender.stopTypingIndicator({ to, isGroup, duration: 0 });
    res.json({ success: true });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}

export async function sendButtonsHandler(req: Request, res: Response) {
  const { to, text, header, footer, buttons, isGroup } = req.body as {
    to: string;
    text: string;
    header?: string;
    footer?: string;
    buttons: readonly { id: string; text: string }[];
    isGroup?: boolean;
  };

  try {
    const result = await res.locals.deps.sender.sendButtons({ to, text, header, footer, buttons, isGroup });
    res.json({ success: true, messageId: result?.key?.id });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
}
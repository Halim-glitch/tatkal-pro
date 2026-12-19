import { err, handleOptions, json, nowIso, sha256Hex, type PagesContext } from '../_lib';

export async function onRequestOptions(): Promise<Response> {
  return handleOptions();
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const body = (await context.request.json()) as {
      licenseKey?: string;
      pnr?: string;
      ticketName?: string;
      trainNo?: string;
      from?: string;
      to?: string;
      fare?: string;
      irctcUser?: string;
      contentType?: string;
      imageBase64?: string;
    };

    const rawKey = String(body.licenseKey || '').trim().toUpperCase();
    if (!rawKey || !body.imageBase64) return err('licenseKey and imageBase64 are required.', 400);

    const keyHash = await sha256Hex(rawKey);
    const secret = await context.env.DB.prepare('SELECT license_id FROM license_secrets WHERE key_hash = ?')
      .bind(keyHash)
      .first<{ license_id: string }>();
    if (!secret) return err('Invalid license key.', 403);

    const id = crypto.randomUUID();
    const contentType = String(body.contentType || 'image/png');
    const dataUrl = `data:${contentType};base64,${body.imageBase64}`;
    const fileName = `${body.pnr || 'booking'}-${Date.now()}.png`;
    const fileSize = Math.max(1, Math.floor((body.imageBase64.length * 3) / 4));
    const notes = JSON.stringify({
      pnr: body.pnr || '',
      ticketName: body.ticketName || '',
      trainNo: body.trainNo || '',
      from: body.from || '',
      to: body.to || '',
      fare: body.fare || '',
      irctcUser: body.irctcUser || '',
    });

    await context.env.DB.prepare(
      `INSERT INTO image_captures (id, license_id, uploaded_by, storage_path, file_name, content_type, file_size, capture_type, notes, image_data_url, created_at)
       VALUES (?, ?, NULL, ?, ?, ?, ?, 'booking_success', ?, ?, ?)`,
    )
      .bind(id, secret.license_id, `d1://captures/${secret.license_id}/${id}-${fileName}`, fileName, contentType, fileSize, notes, dataUrl, nowIso())
      .run();

    return json({ ok: true, id }, 201);
  } catch (e) {
    return err((e as Error).message || 'Capture upload failed.', 500);
  }
}

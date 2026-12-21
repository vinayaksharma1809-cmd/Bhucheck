import { NextRequest, NextResponse } from 'next/server';
import * as pdfParseMod from 'pdf-parse';
import { parseRevenuePdfText } from '@/lib/pdfParser';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parcelId = Number(id);
    if (!Number.isInteger(parcelId) || parcelId <= 0) {
      return NextResponse.json({ error: 'Invalid parcel id' }, { status: 400 });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'PDF file is required' }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json(
        { error: 'Only .pdf files are supported' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: 'PDF exceeds maximum 10 MB size limit' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const pdfParse = (pdfParseMod as unknown as { default?: (b: Buffer) => Promise<{ text: string; numpages: number }> }).default ?? (pdfParseMod as unknown as (b: Buffer) => Promise<{ text: string; numpages: number }>);
    const parsed = await pdfParse(buffer);
    const structured = parseRevenuePdfText(parsed.text || '');

    return NextResponse.json({
      parcel_id: parcelId,
      filename: file.name,
      pages: parsed.numpages,
      ...structured,
      disclaimer:
        'Automated extraction is for quick reference only. Always verify against certified B-1 / Khatauni / Registered Deed copies.',
    });
  } catch (error) {
    console.error('POST /api/parcel/[id]/parse-pdf error:', error);
    return NextResponse.json(
      { error: 'Failed to parse uploaded PDF' },
      { status: 500 }
    );
  }
}

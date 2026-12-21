import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const parcelId = Number(id);
  if (!Number.isInteger(parcelId) || parcelId <= 0) {
    return NextResponse.json({ error: 'Invalid parcel id' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  const lang = body?.lang === 'hi' ? 'hi' : 'en';

  if (!question) {
    return NextResponse.json({ error: 'Question is required' }, { status: 400 });
  }

  const db = getDb();
  const parcel = db
    .prepare(
      `SELECT p.*, j.state, j.district, j.tehsil, j.area_name, j.lgd_code
       FROM parcels p
       JOIN jurisdictions j ON j.id = p.jurisdiction_id
       WHERE p.id = ?`
    )
    .get(parcelId) as Record<string, unknown> | undefined;

  if (!parcel) {
    return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
  }

  const q = question.toLowerCase();
  const khasra = String(parcel.khasra_or_plot_no);
  const areaSqm = Number(parcel.area_sqm);
  const acres = (areaSqm / 4046.86).toFixed(2);
  const state = String(parcel.state);

  // Check for custom rupee amount in chat (e.g., "50 lakh", "1.5 cr", "8000000")
  const lakhMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|लाख)/i);
  const crMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:cr|crore|करोड़)/i);
  const rawNumMatch = q.match(/(\d{6,9})/);
  let customDealValue: number | null = null;
  if (lakhMatch) customDealValue = Math.round(Number(lakhMatch[1]) * 100000);
  else if (crMatch) customDealValue = Math.round(Number(crMatch[1]) * 10000000);
  else if (rawNumMatch) customDealValue = Number(rawNumMatch[1]);

  if (customDealValue && (q.includes('stamp') || q.includes('cost') || q.includes('duty') || q.includes('स्टाम्प') || q.includes('शुल्क'))) {
    const circleVal = Math.round(areaSqm * Number(parcel.circle_rate_per_sqm || 0));
    const taxable = Math.max(customDealValue, circleVal);
    const stampPct = state === 'MP' ? 7.5 : 7.0;
    const regPct = state === 'MP' ? 3.0 : 1.0;
    const stampAmt = Math.round((taxable * stampPct) / 100);
    const regAmt = Math.round((taxable * regPct) / 100);
    const tdsNote =
      taxable >= 5000000
        ? lang === 'hi'
          ? ' 1% TDS (धारा 194-IA) भी लागू होगा।'
          : ' 1% TDS (Sec. 194-IA) also applies.'
        : '';
    return NextResponse.json({
      answer:
        lang === 'hi'
          ? `₹${taxable.toLocaleString('en-IN')} के कर-योग्य मूल्य पर (${state}): स्टाम्प ड्यूटी (${stampPct}%) = ₹${stampAmt.toLocaleString('en-IN')}, पंजीकरण शुल्क (${regPct}%) = ₹${regAmt.toLocaleString('en-IN')}।${tdsNote}`
          : `On ₹${taxable.toLocaleString('en-IN')} taxable value (${state}): Stamp Duty (${stampPct}%) = ₹${stampAmt.toLocaleString('en-IN')}, Registration Fee (${regPct}%) = ₹${regAmt.toLocaleString('en-IN')}.${tdsNote}`,
    });
  }

  if (q.includes('area') || q.includes('size') || q.includes('क्षेत्रफल') || q.includes('कितना')) {
    return NextResponse.json({
      answer:
        lang === 'hi'
          ? `खसरा/प्लॉट ${khasra} का क्षेत्रफल ${areaSqm} वर्ग मीटर (${acres} एकड़) है।`
          : `Survey/Plot ${khasra} has a recorded area of ${areaSqm} sq m (${acres} acres).`,
    });
  }

  if (q.includes('owner') || q.includes('mutation') || q.includes('मालिक') || q.includes('नामांतरण')) {
    const owner = parcel.live_revenue_owner ? String(parcel.live_revenue_owner) : null;
    if (!owner) {
      return NextResponse.json({
        answer:
          lang === 'hi'
            ? `इस कैडस्ट्रल रिकॉर्ड (${parcel.source_name || 'Bhulekh'}) में मालिक का नाम प्रकाशित नहीं है। कृपया B-1 / खतौनी PDF अपलोड करें।`
            : `Owner name is not published on this cadastral extract (${parcel.source_name || 'Bhulekh'}). Please upload a B-1 / Khatauni PDF for instant scan.`,
      });
    }
    return NextResponse.json({
      answer:
        lang === 'hi'
          ? `लाइव राजस्व मालिक: ${owner} (नामांतरण स्थिति: ${parcel.mutation_status || 'Pending'})।`
          : `Live revenue owner: ${owner} (Mutation status: ${parcel.mutation_status || 'Pending'}).`,
    });
  }

  if (q.includes('court') || q.includes('case') || q.includes('dispute') || q.includes('legal') || q.includes('विवाद') || q.includes('कोर्ट')) {
    const cases = db
      .prepare('SELECT forum, case_no, status FROM legal_matters WHERE parcel_id = ?')
      .all(parcelId) as Array<{ forum: string; case_no: string; status: string }>;
    if (cases.length === 0) {
      return NextResponse.json({
        answer:
          lang === 'hi'
            ? `हमारे रिकॉर्ड में खसरा ${khasra} पर कोई कोर्ट केस दर्ज नहीं है। अंतिम पुष्टि के लिए e-Courts की जांच अवश्य करें।`
            : `No court cases are recorded for ${khasra} in our database. Always verify live on e-Courts before registry.`,
      });
    }
    return NextResponse.json({
      answer:
        lang === 'hi'
          ? `${cases.length} मामला दर्ज है: ${cases.map((c) => `${c.forum} (${c.case_no} - ${c.status})`).join(', ')}।`
          : `${cases.length} record(s) found: ${cases.map((c) => `${c.forum} (${c.case_no} - ${c.status})`).join(', ')}.`,
    });
  }

  if (q.includes('where') || q.includes('location') || q.includes('pincode') || q.includes('ulpin') || q.includes('कहाँ')) {
    return NextResponse.json({
      answer:
        lang === 'hi'
          ? `${khasra} ग्राम/वार्ड ${parcel.area_name} (LGD ${parcel.lgd_code}), तहसील ${parcel.tehsil}, जिला ${parcel.district}, ${state} (पिनकोड ${parcel.pincode || 'N/A'}) में स्थित है। ULPIN: ${parcel.ulpin}`
          : `${khasra} is located in ${parcel.area_name} (LGD ${parcel.lgd_code}), Tehsil ${parcel.tehsil}, ${parcel.district}, ${state} (Pincode ${parcel.pincode || 'N/A'}). ULPIN: ${parcel.ulpin}.`,
    });
  }

  return NextResponse.json({
    answer:
      lang === 'hi'
        ? `खसरा/प्लॉट ${khasra} (${parcel.area_name}, ${parcel.district}, ${state}) का क्षेत्रफल ${areaSqm} वर्ग मीटर और ULPIN ${parcel.ulpin} है। आप क्षेत्रफल, मालिक, कोर्ट केस, या किसी राशि (जैसे "50 lakh stamp duty") के बारे में पूछ सकते हैं।`
        : `Plot ${khasra} (${parcel.area_name}, ${parcel.district}, ${state}) has area ${areaSqm} sq m and ULPIN ${parcel.ulpin}. You can ask about area, owner/mutation, court cases, location, or stamp duty for any amount (e.g. "50 lakh stamp duty").`,
  });
}

export interface ParsedRevenuePdfResult {
  detected_khasra_numbers: string[];
  detected_owner_lines: string[];
  area_mentions: string[];
  mortgage_or_lien_flags: string[];
  mutation_mentions: string[];
  deed_type_mentions: string[];
  gpa_mentions: string[];
  diversion_mentions: string[];
  restriction_mentions: string[];
  preview_excerpt: string;
}

export function parseRevenuePdfText(rawText: string): ParsedRevenuePdfResult {
  const normalized = rawText.replace(/\r/g, '\n');
  const lines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Khasra / Survey numbers
  const khasraSet = new Set<string>();
  const khasraRegex =
    /(?:khasra|survey\s*no\.?|kh\.?\s*no\.?|खसरा(?:\s*क्र\.?)?|प्लॉट)\s*[:\-#]?\s*([0-9]+(?:\/[0-9A-Za-z]+)?)/gi;
  for (const match of normalized.matchAll(khasraRegex)) {
    if (match[1]) khasraSet.add(match[1]);
  }

  // 2. Owner / Bhumiswami lines
  const ownerLines: string[] = [];
  const ownerRegex =
    /(?:bhumiswami|owner|khatedar|भूमिस्वामी|खातेदार|नाम)\s*[:\-]?\s*(.+)/i;
  for (const line of lines) {
    const m = line.match(ownerRegex);
    if (m && m[1] && ownerLines.length < 6) {
      ownerLines.push(m[1].slice(0, 120));
    }
  }

  // 3. Area mentions
  const areaSet = new Set<string>();
  const areaRegex =
    /(\d+(?:\.\d+)?\s*(?:hectare|hectares|ha|sq\.?\s*m|sqm|sq\.?\s*ft|acre|acres|हेक्टेयर|वर्ग\s*मीटर))/gi;
  for (const match of normalized.matchAll(areaRegex)) {
    if (match[1]) areaSet.add(match[1].trim());
  }

  // 4. Mortgage / Lien / Bank flags
  const lienFlags: string[] = [];
  const lienKeywords = [
    'bandhak',
    'बंधक',
    'mortgage',
    'loan',
    'hypothecation',
    'lien',
    'cersai',
    'bank',
    'kcc',
    'kisan credit',
  ];
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lienKeywords.some((kw) => lower.includes(kw)) && lienFlags.length < 6) {
      lienFlags.push(line.slice(0, 140));
    }
  }

  // 5. Mutation / Namantaran mentions
  const mutationMentions: string[] = [];
  const mutationKeywords = ['namantaran', 'नामांतरण', 'mutation', 'batwara', 'बटवारा', 'diversion'];
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (mutationKeywords.some((kw) => lower.includes(kw)) && mutationMentions.length < 6) {
      mutationMentions.push(line.slice(0, 140));
    }
  }

  // 6. Deed type, GPA, Diversion, Transfer Restriction mentions
  const collectMatches = (keywords: string[]) => {
    const out: string[] = [];
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (keywords.some((kw) => lower.includes(kw)) && out.length < 5) {
        out.push(line.slice(0, 140));
      }
    }
    return out;
  };

  const deed_type_mentions = collectMatches(['mother deed', 'sale deed', 'विक्रय पत्र', 'बैनामा']);
  const gpa_mentions = collectMatches(['gpa', 'power of attorney', 'mukhtarnama', 'मुख्तारनामा']);
  const diversion_mentions = collectMatches(['diversion', 'clu', 'sec. 59', 'sec 59', 'sec. 80', 'sec 80', 'डायवर्जन']);
  const restriction_mentions = collectMatches(['165', '98', 'patta', 'पट्टा', 'bandhak', 'wakf', 'वक्फ', 'ceiling']);

  const sanitizedExcerpt = normalized
    .replace(/[^\S\n]+/g, ' ')
    .trim()
    .slice(0, 700);

  return {
    detected_khasra_numbers: Array.from(khasraSet).slice(0, 10),
    detected_owner_lines: ownerLines,
    area_mentions: Array.from(areaSet).slice(0, 8),
    mortgage_or_lien_flags: lienFlags,
    mutation_mentions: mutationMentions,
    deed_type_mentions,
    gpa_mentions,
    diversion_mentions,
    restriction_mentions,
    preview_excerpt: sanitizedExcerpt,
  };
}

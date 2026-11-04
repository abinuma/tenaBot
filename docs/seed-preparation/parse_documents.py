import re, json, pathlib, collections
root=pathlib.Path('.')
files=[root/'docs/document/Chat_Bot.txt',root/'docs/document/Chat_Bot2.txt',root/'docs/document/Phase above (1).txt']
out=root/'docs/seed-preparation'
alltopics=[]; allpairs=[]; issues=[]; excluded={'curlyBraceBlocks':0,'genderLabels':0}; seen_codes=collections.defaultdict(list)
# Codes at beginning of a line; supports spaces inside code, HQ/A/O markers.
code_re=re.compile(r'(?m)^\s*((?:[FM]\s*(?:HQ|A|O)?\s*\d+(?:\.\d+)*|[FM]HQ\s*\d+(?:\.\d+)*))\s*\.\s*(.*)$')
q_re=re.compile(r'(?:\d+\s*\.\s*)?ተጠቃሚ\s*[፡:]\s*')
a_re=re.compile(r'ቻትቦት\s*[፡:]\s*-?\s*')
# Strip curly-brace blocks across lines before any parsing.
for path in files:
    raw=path.read_text(encoding='utf-8-sig')
    blocks=re.findall(r'\{[^{}]*\}',raw,flags=re.S); excluded['curlyBraceBlocks']+=len(blocks)
    text=re.sub(r'\{[^{}]*\}',' ',raw,flags=re.S)
    gl=re.findall(r'ጾታ\s*፡\s*(?:ሴት|ወንድ)',text); excluded['genderLabels']+=len(gl)
    text=re.sub(r'ጾታ\s*፡\s*(?:ሴት|ወንድ)',' ',text)
    # collect all topic and heading marker occurrences, then classify by code
    matches=list(code_re.finditer(text))
    for idx,m in enumerate(matches):
        code=re.sub(r'\s+','',m.group(1)).rstrip('.')
        label=m.group(2).strip()
        if not label: issues.append({'file':path.name,'kind':'empty_topic_label','code':code}); continue
        kind='heading' if 'HQ' in code else ('app_download' if re.match(r'^[FM]A',code) else ('question_submission' if re.match(r'^[FM]O',code) else 'topic'))
        normalized=re.sub(r'^[FM](?:HQ|A|O)?','',code)
        audience='female' if code.startswith('F') else 'male'
        # trim trailing prose marker/punctuation only for code's numeric component; preserve full label
        item={'sourceCode':code,'kind':kind,'audience':audience,'langCode':'am','label':label,'file':path.name}
        if kind=='heading':
            target=('F' if audience=='female' else 'M')+normalized
            # entire heading text ends before next topic code or first user-question marker
            end=matches[idx+1].start() if idx+1<len(matches) else len(text)
            segment=text[m.end():end]
            qm=q_re.search(segment)
            if qm: segment=segment[:qm.start()]
            heading=' '.join(label.split()).strip()
            item['topicCode']=target; item['heading']=heading
            if len(heading)>500: issues.append({'file':path.name,'kind':'heading_over_500_chars','code':code,'length':len(heading)})
            if not heading: issues.append({'file':path.name,'kind':'empty_heading','code':code})
            alltopics.append(item); seen_codes[code].append(path.name)
            continue
        alltopics.append(item); seen_codes[code].append(path.name)
    # Parse Q/A markers in original order, each question and answer segmented by the next marker.
    markers=[]
    for m in q_re.finditer(text): markers.append(('q',m.start(),m.end()))
    for m in a_re.finditer(text): markers.append(('a',m.start(),m.end()))
    markers.sort()
    current_topic=None
    # Determine topic context by scanning source order, keep most specific non-HQ topic code.
    topic_matches=matches
    lastq=None
    for j,(typ,start,end) in enumerate(markers):
        if typ!='q': continue
        # parent is last actual topic code before question marker
        prior=[m for m in topic_matches if m.start()<start]
        if not prior:
            issues.append({'file':path.name,'kind':'question_without_parent','offset':start}); continue
        pm=prior[-1]; parent_raw=re.sub(r'\s+','',pm.group(1)).rstrip('.'); parent=re.sub(r'^[FM](?:HQ|A|O)?','',parent_raw); parent=('F' if parent_raw.startswith('F') else 'M')+parent
        # delim question at answer marker or next question/topic heading, preserving same-line answer
        nexta=next((x for x in markers if x[0]=='a' and x[1]>=end),None)
        nextq=next((x for x in markers if x[0]=='q' and x[1]>start),None)
        boundary=nexta[1] if nexta else (nextq[1] if nextq else len(text))
        question=' '.join(text[end:boundary].split()).strip()
        if nexta:
            after=nexta[2]
            nextq2=next((x for x in markers if x[0]=='q' and x[1]>=after),None)
            nexttopic=next((m for m in matches if m.start()>nexta[1]),None)
            stops=[x[1] if isinstance(x, tuple) else x.start() for x in (nextq2,nexttopic) if x]
            ans_end=min(stops) if stops else len(text)
            answer=' '.join(text[after:ans_end].split()).strip()
        else: answer=''
        if not question: issues.append({'file':path.name,'kind':'empty_question','parent':parent,'offset':start})
        if not answer: issues.append({'file':path.name,'kind':'missing_answer','parent':parent,'question':question[:100]})
        rec={'parentSourceCode':parent,'sourceQuestionNumber':None,'question':question,'answer':answer,'langCode':'am','file':path.name}
        # Preserve explicit ordinal if it precedes user marker.
        prefix=text[start:end]; nm=re.match(r'\s*(\d+)\s*\.',prefix)
        if nm: rec['sourceQuestionNumber']=int(nm.group(1))
        if len(answer)>20000: issues.append({'file':path.name,'kind':'answer_over_20000_chars','parent':parent,'length':len(answer)})
        allpairs.append(rec)
# Duplicated source codes across files/text.
duplicates={k:v for k,v in seen_codes.items() if len(v)>1}
# Build category hierarchy from topic codes; HQ entries retained in per-topic heading lookup.
base=[]; headings={}
for t in alltopics:
    if t['kind']=='heading':
        headings.setdefault(t['topicCode'],[]).append(t['heading']); continue
    base.append(t)
bycode=collections.defaultdict(list)
for t in base: bycode[t['sourceCode']].append(t)
for t in base:
    code=t['sourceCode']; m=re.match(r'^([FM])([AO]?)([0-9]+(?:\.[0-9]+)*)$',code)
    if not m: t['parentSourceCode']=None; issues.append({'file':t['file'],'kind':'unrecognized_topic_code','code':code}); continue
    num=m.group(3); t['parentSourceCode']=m.group(1)+num.rsplit('.',1)[0] if '.' in num else None
    t['heading']=headings.get(code,[None])[0]
    if len(headings.get(code,[]))>1: issues.append({'kind':'duplicate_heading','code':code,'count':len(headings[code])})
    if t['parentSourceCode'] and t['parentSourceCode'] not in bycode: issues.append({'file':t['file'],'kind':'missing_parent_code','code':code,'parent':t['parentSourceCode']})
# Q/A to records categories. Question title is navigable category. Keep text unchanged except whitespace collapsing.
for i,p in enumerate(allpairs,1):
    p['questionSourceId']=f"{p['parentSourceCode']}#Q{p['sourceQuestionNumber'] or i}"
    p['parentExists']=p['parentSourceCode'] in bycode
# mark exact repeated entries without merging
for code,locations in duplicates.items(): issues.append({'kind':'repeated_source_code','code':code,'files':locations})
# Build seed representation with categories and FAQ pairs; actual DB runner must resolve IDs/author and avoid writes absent --apply.
prepared={'language':{'code':'am','name':'አማርኛ'},'categories':base,'questionArticles':allpairs,'headings':headings,'excluded':excluded,'sourceFiles':[p.name for p in files]}
(out/'amharic-seed-data.json').write_text(json.dumps(prepared,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
summary={'sourceFiles':{p.name:{'bytes':p.stat().st_size,'lines':len(p.read_text(encoding='utf-8-sig').splitlines())} for p in files},'excluded':excluded,'categoryRowsIncludingRepeatedCodes':len(base),'uniqueCategoryCodes':len(bycode),'headingRows':sum(map(len,headings.values())),'questionArticlePairs':len(allpairs),'appDownloadOptions':sum(t['kind']=='app_download' for t in base),'questionSubmissionOptions':sum(t['kind']=='question_submission' for t in base),'repeatedSourceCodes':duplicates,'issues':issues,'status':'Prepared only; database was not connected or modified.'}
(out/'validation-report.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
# Enrich the report with schema-aware checks so rerunning this parser keeps the
# importer fail-closed until every known source and implementation issue is reviewed.
category_rows=collections.defaultdict(list)
for row in base: category_rows[row['sourceCode']].append(row)
exact_duplicates=[]; conflicting_duplicates=[]
for code,rows in category_rows.items():
    if len(rows)<2: continue
    signatures={(row['kind'],row['label']) for row in rows}
    detail={'sourceCode':code,'entries':[{'file':row['file'],'kind':row['kind'],'label':row['label']} for row in rows]}
    (exact_duplicates if len(signatures)==1 else conflicting_duplicates).append(detail)
missing_question_parents=sorted({q['parentSourceCode'] for q in allpairs if not q['parentExists']})
questions_without_numbers=[q for q in allpairs if q['sourceQuestionNumber'] is None]
question_groups=collections.defaultdict(list)
for q in allpairs: question_groups[(q['parentSourceCode'],q['question'])].append(q)
repeated_questions=[]
for (parent,question),rows in question_groups.items():
    if len(rows)>1:
        repeated_questions.append({'parent':parent,'question':question,'entries':[{'file':q['file'],'answer':q['answer']} for q in rows]})
        issues.append({'kind':'repeated_question_under_parent','parent':parent,'question':question,'count':len(rows)})
issues += [{'kind':'question_parent_not_in_category_list','code':code} for code in missing_question_parents]
issues += [{'kind':'question_number_absent','file':q['file'],'parent':q['parentSourceCode'],'question':q['question']} for q in questions_without_numbers]
action_groups=collections.defaultdict(list)
for row in base:
    if row['kind'] in ('app_download','question_submission'):
        action_groups[(row.get('parentSourceCode'),row['kind'])].append(row)
special_conflicts=[]
for (parent,kind),rows in action_groups.items():
    if len(rows)>1:
        special_conflicts.append({'parentSourceCode':parent,'actionKind':kind,'entries':[{'sourceCode':r['sourceCode'],'label':r['label'],'file':r['file']} for r in rows]})
        issues.append({'kind':'multiple_special_actions_under_parent','parent':parent,'actionKind':kind,'count':len(rows)})
summary.update({
    'sourceCodeDuplicates':{'exactRepeatedCodes':len(exact_duplicates),'conflictingRepeatedCodes':len(conflicting_duplicates),'exactDetails':exact_duplicates,'conflictingDetails':conflicting_duplicates},
    'missingQuestionParentCodes':missing_question_parents,
    'questionDuplicates':repeated_questions,
    'missingAnswers':sum(not q['answer'] for q in allpairs),
    'questionNumberAbsentCount':len(questions_without_numbers),
    'specialActionParentConflicts':special_conflicts,
    'issues':issues,
    'seedBlockers':[
        f'{len(exact_duplicates)+len(conflicting_duplicates)} source codes repeat across files ({len(exact_duplicates)} exact repeats and {len(conflicting_duplicates)} conflicting codes); review provenance before deduplicating.',
        f'{len(missing_question_parents)} question-parent codes are not represented by a category record in the extracted files.',
        f"{sum(row['kind']=='question_submission' for row in base)} O-marker submission options have no source-provided submissionConfirmation text, which the existing category workflow requires.",
        'Audience is requested only on root topics, but current category filtering evaluates each category independently and category API validation requires children to repeat constrained parent audience values. Root-only audience data cannot be safely applied with current behavior.',
        f'{len(special_conflicts)} parent/action combinations contain multiple special-action entries, conflicting with the schema one-per-parent constraint.',
        'Existing database rows could not be checked without connecting to the database; no database was contacted.',
    ],
    'schemaFindings':[
        'Category.parentCategoryId represents hierarchy; source code has no dedicated schema field.',
        'CategoryTranslation stores Amharic name and heading; API validation limits heading to 500 characters.',
        'App-download code maps to CategoryActionType.APP_DOWNLOAD.',
        'O-marker maps to CategoryActionType.QUESTION_SUBMISSION and needs an Amharic submissionConfirmation under current validation.',
        'A user question maps to a navigable TOPIC child category; its answer maps to Content ARTICLE on that leaf, with an am ContentTranslation.',
        'Content.authorId requires an existing Staff. New Content should remain DRAFT, with its Amharic translation UNPUBLISHED until normal review/publishing.',
        'API validation limits article title to 250 characters and body to 20,000 characters.',
        'Current audience validation/filtering conflicts with the instruction to put audience only on root topics; this requires resolution before seeding.',
    ],
    'databaseStatus':'Not connected; no reads or writes were made.',
})
(out/'validation-report.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
report_lines=['# Amharic seed preparation validation report','','**Database status:** Not connected. No seed, migration, or database write was run.','','## Extracted data','',f"- Source files: {', '.join(summary['sourceFiles'])}",f"- Topic/action records: {len(base)} including repeats ({len(bycode)} distinct source codes)",f"- Heading questions: {sum(map(len,headings.values()))}",f"- User-question/article pairs: {len(allpairs)}",f"- App-download actions: {summary['appDownloadOptions']}",f"- User-input (`O`) actions: {summary['questionSubmissionOptions']}",f"- Excluded curly-brace blocks: {excluded['curlyBraceBlocks']}",f"- Excluded gender-label occurrences: {excluded['genderLabels']}",'','## Review findings','',f"- Repeated category/action codes: {len(exact_duplicates)+len(conflicting_duplicates)} ({len(exact_duplicates)} have identical labels/actions; {len(conflicting_duplicates)} conflict).",f"- Duplicate heading records: {sum(i['kind']=='duplicate_heading' for i in issues)}.",f"- Question-parent codes without a category record: {len(missing_question_parents)} ({', '.join(missing_question_parents)}).",f"- Special actions repeated under the same parent and action type: {len(special_conflicts)} (schema permits one per parent).",f"- Questions missing source ordinals: {len(questions_without_numbers)}; their position and text are preserved.",f"- User-question/article pairs with a missing answer: {summary['missingAnswers']}.",f"- Repeated question text under the same parent: {len(repeated_questions)} group(s).",'- No repeated source entry was silently removed. Original wording and punctuation are preserved; only whitespace is normalized.','','## Existing schema mapping','']
report_lines += [f'- {item}' for item in summary['schemaFindings']]
report_lines += ['', '## Seed readiness', '', 'The prepared importer defaults to preview and refuses `--apply` while any report issue or blocker remains. Review source conflicts, missing parent categories, O-marker confirmation text, audience behavior, special-action placement, and existing database matches first.']
(out/'validation-report.md').write_text('\n'.join(report_lines)+'\n',encoding='utf-8')
print(json.dumps({k:summary[k] for k in ('sourceFiles','excluded','categoryRowsIncludingRepeatedCodes','uniqueCategoryCodes','headingRows','questionArticlePairs','appDownloadOptions','questionSubmissionOptions','databaseStatus') if k in summary},indent=2))
print('issueCount',len(issues),'duplicates',len(duplicates))





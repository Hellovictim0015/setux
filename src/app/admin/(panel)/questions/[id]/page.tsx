import Link from 'next/link';
import { notFound } from 'next/navigation';
import { queryOne, Row } from '@/lib/db';
import { Stage, stageSettings } from '@/lib/exam';
import { QuestionForm } from '@/components/QuestionEditor';

export default async function EditQuestion({ params }: { params: Promise<{ id: string }> }) {
  const q = await queryOne<Row>(
    `SELECT q.*, s.name AS subject_name, s.exam_id AS s_exam, s.stage AS s_stage, p.exam_id AS p_exam, p.stage AS p_stage, p.year,
            m.title AS mock_title, m.exam_id AS m_exam, m.stage AS m_stage
     FROM questions q LEFT JOIN subjects s ON s.id = q.subject_id LEFT JOIN pyq_papers p ON p.id = q.paper_id LEFT JOIN mock_tests m ON m.id = q.mock_id WHERE q.id = ?`,
    [Number((await params).id)],
  );
  if (!q) notFound();
  const examId = q.s_exam ?? q.p_exam ?? q.m_exam;
  const st = await stageSettings(examId, (q.s_stage ?? q.p_stage ?? q.m_stage) as Stage);
  const back = q.subject_id ? `/admin/subjects/${q.subject_id}` : q.mock_id ? `/admin/mocks/${q.mock_id}` : `/admin/pyq/${q.paper_id}`;
  return (
    <>
      <div className="page-head"><div><div className="crumbs"><Link href={back}>{q.subject_name ?? q.mock_title ?? `PYQ ${q.year}`}</Link> › प्रश्न बदलें</div><h1>प्रश्न बदलें</h1></div><Link href={back} className="btn">वापस</Link></div>
      <QuestionForm owner={{}} q={q} defaults={{ marks: st.default_marks, negative: st.default_negative }} />
    </>
  );
}

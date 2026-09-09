"use client";

import { BookOpen, RotateCcw } from "lucide-react";
import { SpeechButton } from "@/components/SpeechButton";

export function PracticeFlashcard({ title, ipa, meaning, example, topic, level, image, revealed, finalized, onReveal, onRate }: {
  title: string; ipa?: string; meaning: string; example?: string; topic: string; level?: string; image: string;
  revealed: boolean; finalized: boolean; onReveal: () => void; onRate: (remembered: boolean) => void;
}) {
  // One visible face, natural height: hidden answers never enter the tab order.
  return <div className="v3-flashcard-stage">
    <article className={`v3-flashcard ${revealed ? "is-revealed" : ""}`} aria-label={revealed ? "Thẻ đã mở nghĩa" : "Thẻ ghi nhớ"}>
      <div className={`v3-flashcard-art has-image ${image}`} aria-hidden="true"><span className="topic-cover-image" /></div>
      <div className="v3-flashcard-content">
        <p className="eyebrow">{topic} · {level}</p>
        <h2 lang="en">{title}</h2>
        {ipa && <p className="v3-flashcard-ipa">{ipa}</p>}
        <SpeechButton className="btn-secondary" text={title} language="en-US" label="Nghe phát âm" />
        {revealed ? <div className="v3-flashcard-meaning" role="status"><small>Ý nghĩa</small><h3>{meaning}</h3>{example && <blockquote lang="en">{example}</blockquote>}<p><BookOpen size={16} aria-hidden="true" />Hãy liên tưởng một tình huống của bạn, rồi nhắc lại.</p></div> : <p className="v3-flashcard-invitation">Bạn nhớ nghĩa của {title.includes(" ") ? "nội dung" : "từ"} này không? Nghĩ một chút rồi mở thẻ nhé.</p>}
      </div>
    </article>
    {!finalized && <div className="v3-flashcard-actions">{revealed ? <><button className="btn-secondary" onClick={() => onRate(false)}><RotateCcw size={16} />Cần ôn lại</button><button className="btn-primary" onClick={() => onRate(true)}>Mình đã nhớ</button></> : <button className="btn-primary" onClick={onReveal}>Mở nghĩa & ví dụ</button>}</div>}
    {finalized && <p className="v3-flashcard-saved" role="status">Đã ghi nhận câu trả lời của bạn trong phiên này.</p>}
  </div>;
}

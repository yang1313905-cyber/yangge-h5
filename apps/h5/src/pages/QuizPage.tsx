import { QUIZ_QUESTIONS } from '../../../../shared/quizConfig.ts';
import type { SheepTypeId } from '../../../../shared/types.ts';

// 原稿像素坐标，按 A/B/C/D 顺序。第三题的标签为两列，其余各题左右交错。
type Box = readonly [left: number, top: number, right: number, bottom: number];
const layouts: { width: number; boxes: [Box, Box, Box, Box] }[] = [
  { width: 319, boxes: [[19,204,253,255], [72,262,307,306], [14,325,246,377], [62,394,290,440]] },
  { width: 319, boxes: [[22,188,217,232], [99,247,304,300], [68,315,217,360], [39,380,304,424]] },
  { width: 320, boxes: [[21,234,145,334], [151,210,288,327], [39,349,165,453], [175,344,300,445]] },
  { width: 319, boxes: [[19,194,270,249], [28,256,296,317], [20,321,270,377], [101,384,301,441]] },
  { width: 320, boxes: [[23,206,214,256], [113,262,303,316], [13,322,204,372], [88,379,293,430]] },
];
const height = 567;
// 同一张 4K 画面的选中态，只保留纵坐标 180 到 460 之间的四个选项。
const stripTop = 180;
const stripHeight = 280;

// 第五题原图的两行文字区域（左边、首行中心、行宽）。选中与未选中共用定稿文案。
const wishLabels = [
  [81, 225, 125], [171, 280.5, 126], [71, 340.5, 125], [145.5, 398.5, 139],
] as const;

interface QuizPageProps {
  stepIndex: number;
  selected: SheepTypeId | null;
  onSelectAnswer: (questionIndex: number, sheepType: SheepTypeId) => void;
  onContinue: () => void;
}

export function QuizPage({ stepIndex, selected, onSelectAnswer, onContinue }: QuizPageProps) {
  const index = stepIndex - 1;
  const question = QUIZ_QUESTIONS[index];
  const last = stepIndex === QUIZ_QUESTIONS.length;
  const { width, boxes } = layouts[index];
  const active = question.options.findIndex(option => option.sheepType === selected);
  const selection = boxes[active];
  const src = `./images/yangge/4k/q${stepIndex}`;

  // 只裁出本次点选的区域，避免把整页重绘到低分辨率画布。
  const clipPath = selection && [
    100 * (selection[1] - stripTop) / stripHeight,
    100 * (width - selection[2]) / width,
    100 * (stripTop + stripHeight - selection[3]) / stripHeight,
    100 * selection[0] / width,
  ].map(value => `${value}%`).join(' ');

  return (
    <div className="artboard" role="group" aria-label={`Q${stepIndex}/${QUIZ_QUESTIONS.length} ${question.tag} ${question.title}`}>
      <img src={`${src}.webp`} alt="" width={width === 320 ? 2167 : 2160} height={3840} draggable={false} />
      <img
        className="answer-strip"
        src={`${src}-selected.webp`}
        alt=""
        draggable={false}
        style={{
          top: `${100 * stripTop / height}%`,
          height: `${100 * stripHeight / height}%`,
          clipPath: clipPath ? `inset(${clipPath})` : 'inset(50%)',
        }}
      />
      {stepIndex === 5 && (
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          width="100%" height="100%"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', fontFeatureSettings: '"halt"' }}
          fill="#090607" stroke="#090607" strokeWidth={0.2}
          fontSize={11.4} fontWeight={700} textRendering="geometricPrecision"
        >
          {question.options.map((option, i) => {
            const [x, y, lineWidth] = wishLabels[i];
            const [title, detail] = option.label.split('：');
            return (
              <g key={option.id} transform={`translate(${x} ${y})`} dominantBaseline="central">
                <rect x={-2} y={-9} width={lineWidth + 4} height={33} fill={i === active ? '#ffd640' : '#fff'} stroke="none" />
                <text textLength={50} lengthAdjust="spacingAndGlyphs">{title}：</text>
                <text y={14.4} textLength={lineWidth} lengthAdjust="spacingAndGlyphs">{detail}</text>
              </g>
            );
          })}
        </svg>
      )}
      {question.options.map((option, i) => {
        const [x, y, right, bottom] = boxes[i];
        return (
          <button
            key={option.id}
            className="hit"
            type="button"
            aria-label={`${option.id} ${option.label}`}
            aria-pressed={i === active}
            data-option-id={option.id}
            data-sheep-type={option.sheepType}
            style={{
              left: `${100 * x / width}%`,
              top: `${100 * y / height}%`,
              width: `${100 * (right - x) / width}%`,
              height: `${100 * (bottom - y) / height}%`,
            }}
            onClick={() => onSelectAnswer(index, option.sheepType)}
          />
        );
      })}
      <button
        type="button"
        className="hit next"
        id={last ? 'btn-submit-quiz' : 'btn-next-quiz'}
        aria-label={last ? '查看结果' : '下一题'}
        disabled={!selected}
        onClick={onContinue}
      />
    </div>
  );
}

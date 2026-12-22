import { SHEEP_PERSONAS } from '../../../../shared/quizConfig.ts';
import type { SheepTypeId } from '../../../../shared/types.ts';

interface ResultPageProps {
  sheepType: SheepTypeId;
  wishLabel?: string;
  onShare: () => void;
  onDirectLead: () => void;
  onRetakeQuiz: () => void;
}

export function ResultPage({ sheepType, wishLabel, onShare, onDirectLead, onRetakeQuiz }: ResultPageProps) {
  const persona = SHEEP_PERSONAS[sheepType];
  const src = `./images/yangge/4k/${sheepType}.png`;

  return (
    <div className="artboard result">
      <img
        src={src}
        width={2160}
        height={sheepType === 'racer' ? 5076 : 5092}
        alt={[
          persona.name, persona.badgeTitle, persona.quote, '关键词', ...persona.shortTags,
          ...persona.description, '羊年开运搭子', persona.vehicle.modelCode, persona.vehicle.category,
          wishLabel,
        ].filter(Boolean).join(' ')}
      />
      <button className="hit vehicle" id="btn-go-lead" type="button"
        aria-label={`${persona.vehicle.modelName} 预约登记`} onClick={onDirectLead} />
      <button className="hit retake" type="button" aria-label="再测一次" onClick={onRetakeQuiz} />
      <button className="hit share" type="button" id="btn-go-share" aria-label="分享我的羊格" onClick={onShare} />
    </div>
  );
}

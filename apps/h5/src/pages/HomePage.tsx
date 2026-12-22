export function HomePage({ onStartQuiz }: { onStartQuiz: () => void }) {
  return (
    <div className="artboard">
      <img
        src="./images/yangge/4k/cover.webp"
        alt="新大洲本田 测测你的新年「羊格」 原来你是这种羊！"
        width="2160"
        height="3840"
        fetchPriority="high"
        draggable={false}
      />
      <button
        className="hit start"
        type="button"
        id="btn-start-quiz"
        aria-label="开始测试"
        onClick={onStartQuiz}
      />
    </div>
  );
}

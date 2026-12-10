import React from 'react';
import type { QuizScoreResult } from '../../../../shared/types.ts';

interface RadarBarsProps {
  dimensions: QuizScoreResult['dimensions'];
  accentColor: string;
}

export const RadarBars: React.FC<RadarBarsProps> = ({ dimensions, accentColor }) => {
  return (
    <div className="radar-bars">
      {dimensions.map((dim) => (
        <div className="radar-bar-item" key={dim.key}>
          <label>
            <span>{dim.label}</span>
            <span style={{ color: accentColor }}>{dim.score}%</span>
          </label>
          <div className="radar-bar-track">
            <div
              className="radar-bar-fill"
              style={{
                width: `${dim.score}%`,
                background: `linear-gradient(90deg, #ff9a3c 0%, ${accentColor} 100%)`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

import Link from 'next/link';
import ComplexityBadge from './ComplexityBadge';

export default function SkillCard({ skill }) {
  return (
    <Link href={`/library/${skill.id}`} className="skill-card glass-card">
      <div className="skill-card-header">
        <span className={`badge badge-${skill.artifactType}`}>
          {skill.artifactType}
        </span>
        {skill.timesUsed > 0 && (
          <span className="skill-usage-count">{skill.timesUsed}x used</span>
        )}
      </div>

      <h3 className="skill-card-name">{skill.name}</h3>

      {skill.description && (
        <p className="skill-card-desc">{skill.description}</p>
      )}

      <div className="skill-card-footer">
        <ComplexityBadge score={skill.complexityScore} />
        {skill.validationScore != null && (
          <span className={`validation-score ${skill.validationScore >= 80 ? 'score-pass' : skill.validationScore >= 50 ? 'score-warn' : 'score-fail'}`}>
            {skill.validationScore}/100
          </span>
        )}
        {skill.task && (
          <span className="skill-card-task">{skill.task.title}</span>
        )}
      </div>

      {skill.tags && skill.tags.length > 0 && (
        <div className="task-card-tags" style={{ marginTop: 8 }}>
          {skill.tags.map((tag) => (
            <span key={tag} className="task-tag">{tag}</span>
          ))}
        </div>
      )}
    </Link>
  );
}

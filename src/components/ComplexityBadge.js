export default function ComplexityBadge({ score }) {
  if (!score) return null;

  const segments = 10;
  const getClass = (i) => {
    if (i >= score) return '';
    if (i < 3) return 'active-low';
    if (i < 6) return 'active-mid';
    if (i < 8) return 'active-high';
    return 'active-extreme';
  };

  return (
    <div className="complexity-bar" title={`Complexity: ${score}/10`}>
      {Array.from({ length: segments }, (_, i) => (
        <div key={i} className={`segment ${getClass(i)}`} />
      ))}
    </div>
  );
}

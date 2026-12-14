import { useState } from 'react';

export default function AskFundiAI() {
  const [category, setCategory] = useState('Plumbing');
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAsk = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    setReply('');
    try {
      const res = await fetch('http://localhost:8000/api/ai/ask-fundi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, question })
      });
      const data = await res.json();
      setReply(data.advice || data.error);
    } catch {
      setReply('Could not reach AI Assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card ai-box">
      <h3>Ask Fundi AI — DIY Check &amp; Hardware Shopping List</h3>
      <p style={{ fontSize: '14px', color: '#374151', margin: '6px 0 12px' }}>
        Ask whether you can fix a minor issue yourself or what items to buy at your local hardware before booking a fundi.
      </p>
      <form onSubmit={handleAsk} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <select style={{ maxWidth: '180px' }} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="Plumbing">Plumbing</option>
          <option value="Electrical">Electrical</option>
          <option value="Painting">Painting</option>
          <option value="Welding">Welding</option>
          <option value="Carpentry">Carpentry</option>
        </select>
        <input
          style={{ flex: 1 }}
          placeholder="e.g., My kitchen tap is dripping nonstop..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={loading} style={{ height: '40px', marginTop: '6px' }}>
          {loading ? 'Thinking...' : 'Ask Fundi AI'}
        </button>
      </form>
      {reply && <div className="ai-reply">{reply}</div>}
    </div>
  );
}

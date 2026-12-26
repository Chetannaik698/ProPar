import { useState } from 'react';

function App() {
  const [task, setTask] = useState('');
  const [tasks, setTasks] = useState([]);

  return (
    <div>
      <h2>Task Manager</h2>
      <input onChange={e => setTask(e.target.value)} />
      <button onClick={() => {
        setTasks([...tasks, task]);
        setTask('');
      }}>Add</button>

      {tasks.map((t, i) => <p key={i}>{t}</p>)}
    </div>
  );
}

export default App;
import { useEffect, useState } from 'react';
import { apiFetch } from '../utils/api';

function Tickets() {
  const [tickets, setTickets] = useState([]);

  useEffect(() => {
    apiFetch('/api/staff/tickets/')
      .then((res) => res.json())
      .then((data) => setTickets(Array.isArray(data) ? data : data.tickets || []))
      .catch((err) => console.error(err));
  }, []);

  return (
    <div className="p-4 text-white">
      <h1 className="text-2xl font-bold mb-4">Tickets</h1>
      <ul className="space-y-2">
        {tickets.map((t) => (
          <li key={t.id} className="bg-gray-800 p-3 rounded">
            {t.booking_reference || t.name || `Ticket #${t.id}`}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Tickets;

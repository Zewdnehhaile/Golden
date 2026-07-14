import { useEffect, useState } from "react";

function Tickets() {
  const [tickets, setTickets] = useState([]);

  useEffect(() => {
    fetch("https://golden-bus-backend.onrender.com/api/tickets/")
      .then((res) => res.json())
      .then((data) => setTickets(data))
      .catch((err) => console.error(err));
  }, []);

  return (
    <div className="p-4 text-white">
      <h1 className="text-2xl font-bold mb-4">Tickets</h1>
      <ul className="space-y-2">
        {tickets.map((t) => (
          <li key={t.id} className="bg-gray-800 p-3 rounded">{t.name}</li>
        ))}
      </ul>
    </div>
  );
}

export default Tickets;

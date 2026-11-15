import React, { useState } from 'react';

const AUTHOR_URL = 'https://www.amazon.com/author/shanonwilliams1';

const books = [
  {
    title: 'Back of the Ridge',
    genre: 'Horror',
    description: 'Appalachian horror set deep in Harlan County, Kentucky. The Brock family and the darkness that lives on the ridge.',
    amazon: 'https://www.amazon.com/s?k=back+of+the+ridge+shanon+williams&i=stripbooks',
    emoji: '🏔️',
    color: 'from-slate-800 to-slate-600',
  },
  {
    title: 'Granite Ridge: The Frequency',
    genre: 'Speculative Fiction',
    description: 'Book 1 of the Granite Ridge Trilogy. A planetary frequency network hidden beneath Marble Falls, Texas.',
    amazon: 'https://www.amazon.com/s?k=granite+ridge+frequency+shanon+williams&i=stripbooks',
    emoji: '⚡',
    color: 'from-indigo-800 to-indigo-600',
  },
  {
    title: 'Granite Ridge Trilogy',
    genre: 'Speculative Fiction',
    description: 'All three books in the Granite Ridge series. Set in Marble Falls, Texas. Speculative fiction with deep roots.',
    amazon: AUTHOR_URL,
    emoji: '📡',
    color: 'from-purple-800 to-purple-600',
  },
  {
    title: 'The Wraith Team',
    genre: 'CIA Thriller',
    description: 'A CIA black-ops thriller. When the mission goes dark, the team is all that\'s left.',
    amazon: 'https://www.amazon.com/s?k=wraith+team+shanon+williams&i=stripbooks',
    emoji: '🕵️',
    color: 'from-zinc-800 to-zinc-600',
  },
  {
    title: 'Six Days at Willow Bend',
    genre: 'Romantic Comedy',
    description: 'A warm, funny story about family, second chances, and what happens when life drops you somewhere unexpected.',
    amazon: 'https://www.amazon.com/s?k=six+days+willow+bend+shanon+williams&i=stripbooks',
    emoji: '❤️',
    color: 'from-rose-800 to-rose-600',
  },
  {
    title: 'What the River Gives',
    genre: 'Fiction',
    description: 'Set in Kingsland, Texas. A Hill Country story about Rob Links and what the river takes and gives back.',
    amazon: 'https://www.amazon.com/s?k=what+river+gives+shanon+williams&i=stripbooks',
    emoji: '🌊',
    color: 'from-teal-800 to-teal-600',
  },
  {
    title: 'The Count',
    genre: 'Mystery / Thriller',
    description: 'Book 1 of the Nita Boyd series. Insurance investigator Nita Boyd takes on a case that goes deeper than anyone expected.',
    amazon: 'https://www.amazon.com/s?k=the+count+nita+boyd+shanon+williams&i=stripbooks',
    emoji: '🔍',
    color: 'from-amber-800 to-amber-600',
  },
  {
    title: 'The Hole Watch',
    genre: 'Industrial Thriller',
    description: 'A jobsite thriller from the inside of a trench box. 40 chapters of industrial horror drawn from real experience.',
    amazon: 'https://www.amazon.com/s?k=hole+watch+shanon+williams&i=stripbooks',
    emoji: '⚠️',
    color: 'from-orange-800 to-orange-600',
  },
  {
    title: 'Three Miles of Glass',
    genre: 'Historical Fiction',
    description: 'The 1930s Hawk\'s Nest Tunnel disaster. Silicosis. The workers who were buried by the story no one wanted to tell.',
    amazon: 'https://www.amazon.com/s?k=three+miles+glass+shanon+williams&i=stripbooks',
    emoji: '⛏️',
    color: 'from-stone-800 to-stone-600',
  },
  {
    title: 'Land and Numbers Do Funny Things',
    genre: 'Fiction',
    description: 'Church, land, conspiracy. What happens when the numbers don\'t add up and nobody wants to explain why.',
    amazon: 'https://www.amazon.com/s?k=land+numbers+funny+things+shanon+williams&i=stripbooks',
    emoji: '📜',
    color: 'from-green-800 to-green-600',
  },
  {
    title: 'The Grin',
    genre: 'Horror',
    description: 'Short and sharp. A horror story that stays with you.',
    amazon: 'https://www.amazon.com/s?k=the+grin+shanon+williams&i=stripbooks',
    emoji: '😬',
    color: 'from-red-900 to-red-700',
  },
  {
    title: 'My Life with AI',
    genre: 'Nonfiction',
    description: 'A 20-year construction worker builds real software with no coding background — just an iPhone and AI tools.',
    amazon: 'https://www.amazon.com/s?k=my+life+with+AI+shanon+williams&i=stripbooks',
    emoji: '🤖',
    color: 'from-blue-800 to-blue-600',
  },
  {
    title: 'Dinosaur Coloring Adventures',
    genre: "Children's",
    description: 'Big, bold dinosaur pages for kids. Hours of coloring fun.',
    amazon: 'https://www.amazon.com/s?k=dinosaur+coloring+adventures+shanon+williams&i=stripbooks',
    emoji: '🦕',
    color: 'from-lime-700 to-lime-500',
  },
];

const genres = ['All', ...Array.from(new Set(books.map(b => b.genre)))];

export default function BooksStore() {
  const [activeGenre, setActiveGenre] = useState('All');

  const filtered = activeGenre === 'All' ? books : books.filter(b => b.genre === activeGenre);

  return (
    <div className="min-h-screen bg-gray-950 text-white p-4 pb-16">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white mb-1">Books & Store</h1>
        <p className="text-gray-400 text-sm">
          {books.length} titles on Amazon KDP &nbsp;·&nbsp;
          <a
            href={AUTHOR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 underline hover:text-blue-300"
          >
            View Author Page ↗
          </a>
        </p>
      </div>

      {/* Genre filter */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 no-scrollbar">
        {genres.map(g => (
          <button
            key={g}
            onClick={() => setActiveGenre(g)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              activeGenre === g
                ? 'bg-blue-600 text-white'
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Book grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {filtered.map(book => (
          <a
            key={book.title}
            href={book.amazon}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-xl overflow-hidden hover:scale-[1.02] transition-transform"
          >
            <div className={`bg-gradient-to-br ${book.color} p-4`}>
              <div className="flex items-start gap-3">
                <span className="text-3xl">{book.emoji}</span>
                <div className="flex-1 min-w-0">
                  <span className="inline-block text-xs font-medium bg-black/30 text-white/80 px-2 py-0.5 rounded mb-1">
                    {book.genre}
                  </span>
                  <h2 className="text-white font-bold leading-tight">{book.title}</h2>
                  <p className="text-white/70 text-xs mt-1 leading-snug">{book.description}</p>
                  <span className="inline-block mt-2 text-xs text-white/90 font-medium border border-white/30 px-2 py-1 rounded-lg">
                    View on Amazon ↗
                  </span>
                </div>
              </div>
            </div>
          </a>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-8 text-center">
        <a
          href={AUTHOR_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block bg-orange-500 hover:bg-orange-400 text-white font-semibold px-6 py-3 rounded-xl transition-colors"
        >
          See All Books on Amazon ↗
        </a>
      </div>
    </div>
  );
}

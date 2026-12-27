import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, orderBy, onSnapshot, updateDoc, doc, arrayUnion } from 'firebase/firestore';
import { toast } from 'sonner';
import { Vote } from 'lucide-react';
import { motion } from 'motion/react';

export default function PollWidget() {
  const [activePolls, setActivePolls] = useState<any[]>([]);
  const [votedPolls, setVotedPolls] = useState<Record<string, string>>({}); // pollId -> optionId

  useEffect(() => {
    const savedVotes = localStorage.getItem('zypto_voted_polls');
    if (savedVotes) {
      setVotedPolls(JSON.parse(savedVotes));
    }

    const q = query(collection(db, 'polls'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const polls = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((p: any) => p.active);
      setActivePolls(polls);
    });
    return () => unsubscribe();
  }, []);

  const handleVote = async (pollId: string, optionId: string) => {
    if (votedPolls[pollId]) {
      toast.error("You have already voted!");
      return;
    }
    
    const updatedVotes = { ...votedPolls, [pollId]: optionId };
    setVotedPolls(updatedVotes);
    localStorage.setItem('zypto_voted_polls', JSON.stringify(updatedVotes));
    toast.success('Vote recorded!');

    try {
      const pollRef = doc(db, 'polls', pollId);
      const poll = activePolls.find(p => p.id === pollId);
      if (!poll) return;

      const newOptions = poll.options.map((opt: any) => {
        if (opt.id === optionId) {
          return { ...opt, votes: (opt.votes || 0) + 1 };
        }
        return opt;
      });

      await updateDoc(pollRef, { options: newOptions });
    } catch (err) {
      const revertVotes = { ...votedPolls };
      delete revertVotes[pollId];
      setVotedPolls(revertVotes);
      localStorage.setItem('zypto_voted_polls', JSON.stringify(revertVotes));
      toast.error('Failed to submit vote');
    }
  };

  if (activePolls.length === 0) return null;

  return (
    <div className="space-y-4 my-6">
      {activePolls.map(poll => {
        const totalVotes = poll.options.reduce((acc: number, opt: any) => acc + (opt.votes || 0), 0);
        const hasVoted = !!votedPolls[poll.id];

        return (
          <div key={poll.id} className="bg-gradient-to-br from-primary/20 to-primary/5 rounded-3xl p-6 border-2 border-primary/20">
             <div className="flex items-center gap-2 mb-4">
               <div className="p-2 bg-primary text-black rounded-lg">
                 <Vote size={18} />
               </div>
               <h3 className="font-black text-lg text-gray-900 leading-tight">{poll.question}</h3>
             </div>

             {poll.image && (
               <div className="mb-4 rounded-xl overflow-hidden shadow-sm border-2 border-white">
                 <img src={poll.image} alt={poll.question} className="w-full h-48 object-cover" />
               </div>
             )}

             <div className="space-y-3">
               {poll.options.map((opt: any) => {
                 const isSelected = votedPolls[poll.id] === opt.id;
                 const percentage = totalVotes === 0 ? 0 : Math.round((opt.votes / totalVotes) * 100);
                 
                 return (
                   <button
                     key={opt.id}
                     disabled={hasVoted}
                     onClick={() => handleVote(poll.id, opt.id)}
                     className={"w-full text-left relative overflow-hidden rounded-xl p-4 transition-all duration-300 border-2 " + (isSelected ? "border-primary bg-primary/10" : "border-white bg-white hover:border-primary/50")}
                   >
                     {hasVoted && (
                       <motion.div 
                         initial={{ width: 0 }}
                         animate={{ width: percentage + "%" }}
                         transition={{ duration: 1, ease: 'easeOut' }}
                         className="absolute top-0 left-0 bottom-0 bg-primary/20" 
                       />
                     )}
                     <div className="relative z-10 flex justify-between font-bold text-sm">
                       <span>{opt.text}</span>
                       {hasVoted && <span>{percentage}%</span>}
                     </div>
                   </button>
                 );
               })}
             </div>
             
             {hasVoted && (
               <p className="text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-4">
                 {totalVotes} total votes
               </p>
             )}
          </div>
        );
      })}
    </div>
  );
}

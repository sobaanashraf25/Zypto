import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { Plus, Trash2, Edit2, X, BarChart2, Image as ImageIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { uploadImageToImgbb } from '../services/imgbbService';

export default function AdminPolls() {
  const [polls, setPolls] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPoll, setNewPoll] = useState({
    question: '',
    image: '',
    options: [{ id: '1', text: '', votes: 0 }, { id: '2', text: '', votes: 0 }],
    active: true
  });
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'polls'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setPolls(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsubscribe();
  }, []);

  const addOption = () => {
    setNewPoll(prev => ({
      ...prev,
      options: [...prev.options, { id: Date.now().toString(), text: '', votes: 0 }]
    }));
  };

  const removeOption = (id: string) => {
    if (newPoll.options.length <= 2) {
      toast.error('A poll must have at least 2 options');
      return;
    }
    setNewPoll(prev => ({
      ...prev,
      options: prev.options.filter(o => o.id !== id)
    }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const url = await uploadImageToImgbb(file);
      setNewPoll(prev => ({ ...prev, image: url }));
      toast.success('Image uploaded for poll');
    } catch (err: any) {
      toast.error(err.message || 'Error uploading image');
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreatePoll = async () => {
    if (!newPoll.question.trim()) return toast.error('Question is required');
    if (newPoll.options.some(o => !o.text.trim())) return toast.error('All options must have text');

    try {
      await addDoc(collection(db, 'polls'), {
        ...newPoll,
        createdAt: new Date().toISOString()
      });
      toast.success('Poll created successfully!');
      setIsModalOpen(false);
      setNewPoll({ question: '', image: '', options: [{ id: '1', text: '', votes: 0 }, { id: '2', text: '', votes: 0 }], active: true });
    } catch (err: any) {
      console.error(err);
      toast.error('Error creating poll: ' + (err.message || 'Unknown error'));
    }
  };

  const togglePollStatus = async (pollId: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, 'polls', pollId), { active: !currentStatus });
      toast.success("Poll " + (!currentStatus ? "activated" : "deactivated"));
    } catch (err) {
      toast.error('Failed to change status');
    }
  };

  const deletePoll = async (pollId: string) => {
    if (!window.confirm("Are you sure you want to delete this poll? Responses will be lost.")) return;
    try {
      await deleteDoc(doc(db, 'polls', pollId));
      toast.success('Poll deleted');
    } catch (err) {
      toast.error('Failed to delete poll');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h2 className="text-lg font-black text-gray-900 uppercase flex items-center gap-2"><BarChart2 size={20} className="text-primary"/> Polls & Feedback</h2>
          <p className="text-xs text-gray-500 font-medium">Gather user input directly on the home page</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-black text-white font-black px-4 py-2 rounded-xl flex items-center gap-2"
        >
          <Plus size={18} /> Create Poll
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {polls.map(poll => {
           const totalVotes = poll.options.reduce((acc: number, val: any) => acc + (val.votes || 0), 0);
           
           return (
             <div key={poll.id} className={"bg-white p-5 rounded-2xl border-2 shadow-sm " + (poll.active ? "border-primary/20" : "border-gray-100")}>
               <div className="flex justify-between items-start mb-4">
                 <h3 className="font-bold text-gray-900 pr-4">{poll.question}</h3>
                 <div className={"px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest " + (poll.active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500")}>
                    {poll.active ? 'Live' : 'Ended'}
                 </div>
               </div>

               <div className="space-y-2 mb-4">
                 {poll.options.map((opt: any) => {
                   const percentage = totalVotes === 0 ? 0 : Math.round((opt.votes / totalVotes) * 100);
                   return (
                     <div key={opt.id} className="relative bg-gray-50 rounded-lg p-2 overflow-hidden border border-gray-100">
                       <div 
                         className="absolute top-0 left-0 bottom-0 bg-primary/20"
                         style={{ width: percentage + "%" }}
                       />
                       <div className="relative flex justify-between z-10 text-xs font-semibold">
                         <span>{opt.text}</span>
                         <span>{percentage}% ({opt.votes || 0})</span>
                       </div>
                     </div>
                   );
                 })}
               </div>

               <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                 <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{totalVotes} Total Votes</span>
                 <div className="flex gap-2">
                   <button 
                     onClick={() => togglePollStatus(poll.id, poll.active)}
                     className={"px-3 py-1.5 rounded-lg text-xs font-bold " + (poll.active ? "bg-orange-50 text-orange-600 border border-orange-100" : "bg-green-50 text-green-600 border border-green-100")}
                   >
                     {poll.active ? 'End Poll' : 'Reactivate'}
                   </button>
                   <button onClick={() => deletePoll(poll.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors">
                     <Trash2 size={16} />
                   </button>
                 </div>
               </div>
             </div>
           );
        })}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl"
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-black">Create New Poll</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-900 bg-gray-100 p-2 rounded-full">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Question</label>
                <input 
                  type="text" 
                  value={newPoll.question}
                  onChange={e => setNewPoll({...newPoll, question: e.target.value})}
                  className="w-full bg-gray-50 border-2 border-gray-100 rounded-xl px-4 py-3 font-bold text-gray-900 focus:border-black outline-none"
                  placeholder="e.g. What new feature do you want next?"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Poll Image (Optional)</label>
                <div className="flex items-center gap-4">
                  {newPoll.image && (
                    <img src={newPoll.image} alt="Poll Preview" className="w-16 h-16 object-cover rounded-xl border border-gray-200" />
                  )}
                  <label className="cursor-pointer bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl px-4 py-3 flex-1 text-center hover:bg-gray-100 transition-colors">
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={isUploading} />
                    <span className="text-sm font-bold text-gray-500 flex justify-center items-center gap-2">
                       <ImageIcon size={18} /> {isUploading ? 'Uploading...' : 'Upload Image'}
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Options</label>
                <div className="space-y-2">
                  {newPoll.options.map((opt, index) => (
                    <div key={opt.id} className="flex gap-2">
                      <input 
                        type="text" 
                        value={opt.text}
                        onChange={e => {
                          const newOpts = [...newPoll.options];
                          newOpts[index].text = e.target.value;
                          setNewPoll({...newPoll, options: newOpts});
                        }}
                        className="flex-1 bg-gray-50 border-2 border-gray-100 rounded-xl px-4 py-2 font-medium text-sm focus:border-black outline-none"
                        placeholder={"Option " + (index + 1)}
                      />
                      <button onClick={() => removeOption(opt.id)} className="px-3 bg-red-50 text-red-500 rounded-xl hover:bg-red-100">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
                <button 
                  onClick={addOption}
                  className="mt-3 text-xs font-bold text-primary flex items-center gap-1 uppercase tracking-widest hover:text-black"
                >
                  <Plus size={14} /> Add Option
                </button>
              </div>

              <div className="pt-4">
                <button 
                  onClick={handleCreatePoll}
                  className="w-full bg-black text-white font-black uppercase tracking-widest py-4 rounded-xl shadow-lg border border-black"
                >
                  Launch Poll
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

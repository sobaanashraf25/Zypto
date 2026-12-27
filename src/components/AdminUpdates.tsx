import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, doc, deleteDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { Plus, Trash2, X, Download, Smartphone } from 'lucide-react';
import { motion } from 'motion/react';

export default function AdminUpdates() {
  const [updates, setUpdates] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newUpdate, setNewUpdate] = useState({
    version: '',
    url: '',
    notes: '',
    forceUpdate: false
  });

  useEffect(() => {
    const q = query(collection(db, 'appUpdates'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUpdates(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsubscribe();
  }, []);

  const handleCreateUpdate = async () => {
    if (!newUpdate.version || !newUpdate.url) {
      toast.error('Version and URL are required');
      return;
    }
    
    try {
      await addDoc(collection(db, 'appUpdates'), {
        ...newUpdate,
        createdAt: new Date().toISOString()
      });

      toast.success('App update released successfully!');
      setIsModalOpen(false);
      setNewUpdate({ version: '', url: '', notes: '', forceUpdate: false });
    } catch (err: any) {
      toast.error('Error creating app update: ' + err.message);
    }
  };

  const deleteUpdate = async (updateId: string) => {
    if (!window.confirm('Are you sure you want to delete this update release?')) return;
    try {
      await deleteDoc(doc(db, 'appUpdates', updateId));
      toast.success('Update deleted');
    } catch (err) {
      toast.error('Failed to delete update');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h2 className="text-lg font-black text-gray-900 uppercase flex items-center gap-2"><Smartphone size={20} className="text-primary"/> App Updates (APK)</h2>
          <p className="text-xs text-gray-500 font-medium">Manage Android app releases</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-black text-white font-black px-4 py-2 rounded-xl flex items-center gap-2"
        >
          <Plus size={18} /> New Release
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {updates.map((update, index) => (
          <div key={update.id} className={"bg-white p-5 rounded-2xl border-2 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between " + (index === 0 ? "border-primary/40 shadow-md bg-yellow-50/20" : "border-gray-100")}>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-xl font-black">{update.version}</span>
                {index === 0 && <span className="text-[10px] bg-primary text-black px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">Latest</span>}
                {update.forceUpdate && <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">Required</span>}
              </div>
              <p className="text-sm text-gray-600 font-medium break-all mb-2">{update.url}</p>
              {update.notes && <p className="text-xs text-gray-500 bg-gray-50 p-2 rounded-lg border border-gray-100">{update.notes}</p>}
            </div>
            
            <div className="flex items-center gap-3 min-w-[200px] justify-end border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 pl-0 md:pl-4 w-full md:w-auto">
              <div className="text-right flex-1">
                 <p className="text-[10px] font-bold text-gray-400 uppercase">Released On</p>
                 <p className="text-sm font-medium">{new Date(update.createdAt).toLocaleDateString()}</p>
              </div>
              <button onClick={() => deleteUpdate(update.id)} className="text-red-500 hover:bg-red-50 p-2 rounded-xl text-xs flex items-center gap-1 font-bold">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl"
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-black">Create New Release</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-900 bg-gray-100 p-2 rounded-full">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Version Number</label>
                <input 
                  type="text" 
                  value={newUpdate.version}
                  onChange={e => setNewUpdate({...newUpdate, version: e.target.value})}
                  className="w-full bg-gray-50 border-2 border-gray-100 rounded-xl px-4 py-3 font-bold text-gray-900 focus:border-black focus:ring-0 outline-none"
                  placeholder="e.g. 1.0.5"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">APK Download URL</label>
                <input 
                  type="url" 
                  value={newUpdate.url}
                  onChange={e => setNewUpdate({...newUpdate, url: e.target.value})}
                  className="w-full bg-gray-50 border-2 border-gray-100 rounded-xl px-4 py-3 font-medium text-gray-900 focus:border-black outline-none"
                  placeholder="https://your-apk-link.com/app.apk"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Release Notes</label>
                <textarea 
                  value={newUpdate.notes}
                  onChange={e => setNewUpdate({...newUpdate, notes: e.target.value})}
                  className="w-full bg-gray-50 border-2 border-gray-100 rounded-xl px-4 py-3 font-medium h-24 focus:border-black outline-none"
                  placeholder="What's new in this update?"
                />
              </div>

              <div className="flex items-center gap-3 bg-red-50 text-red-900 p-3 rounded-xl border border-red-100">
                <input 
                  type="checkbox" 
                  id="forceUpdate"
                  checked={newUpdate.forceUpdate}
                  onChange={e => setNewUpdate({...newUpdate, forceUpdate: e.target.checked})}
                  className="w-5 h-5 rounded text-red-600 focus:ring-red-500"
                />
                <label htmlFor="forceUpdate" className="font-bold cursor-pointer text-sm">Force Users to Update</label>
              </div>

              <div className="pt-4">
                <button 
                  onClick={handleCreateUpdate}
                  className="w-full bg-black text-white font-black uppercase tracking-widest py-4 rounded-xl shadow-lg border border-black"
                >
                  Publish Release
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

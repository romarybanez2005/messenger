import { useState, useRef, useEffect } from 'react';
import { router } from '@inertiajs/react';

export default function Register() {
    const [form, setForm] = useState({
        first_name: '',
        middle_name: '',
        last_name: '',
        username: '',
        password: '',
    });
    const [profileFile, setProfileFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [errors, setErrors] = useState({});
    const [showPw, setShowPw] = useState(false);
    const [toast, setToast] = useState('');
    const fileRef = useRef(null);

    useEffect(() => {
        if (toast) {
            const t = setTimeout(() => setToast(''), 4000);
            return () => clearTimeout(t);
        }
    }, [toast]);

    function handleChange(e) {
        setForm({ ...form, [e.target.name]: e.target.value });
        setErrors({ ...errors, [e.target.name]: null });
    }

    function handleFile(e) {
        const file = e.target.files[0];
        if (!file) return;
        setProfileFile(file);
        setPreview(URL.createObjectURL(file));
        setErrors({ ...errors, profile: null });
    }

    function handleSubmit(e) {
        e.preventDefault();
        const data = new FormData();
        data.append('first_name', form.first_name);
        if (form.middle_name) data.append('middle_name', form.middle_name);
        data.append('last_name', form.last_name);
        data.append('username', form.username);
        data.append('password', form.password);
        if (profileFile) data.append('profile', profileFile);

        router.post('/register', data, {
            onError: errs => setErrors(errs),
            onSuccess: () => {
                setToast('Account created successfully!');
                setTimeout(() => router.get('/login'), 1500);
            },
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-indigo-950 to-gray-900 flex items-center justify-center p-4 relative overflow-hidden">
            {toast && (
                <div className="fixed top-4 right-4 z-50 flex items-center gap-2.5 bg-emerald-900/80 border border-emerald-700/50 text-emerald-200 text-sm px-4 py-3 rounded-xl shadow-2xl backdrop-blur-sm animate-[slideIn_0.3s_ease-out]">
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    {toast}
                    <button onClick={() => setToast('')} className="ml-2 text-emerald-400/60 hover:text-emerald-200">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
            )}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent pointer-events-none" />
            <div className="absolute top-1/3 left-1/3 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl" />
            <div className="absolute bottom-1/3 right-1/4 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl" />
            <form onSubmit={handleSubmit} className="relative w-full max-w-lg backdrop-blur-xl bg-white/5 border border-white/10 rounded-3xl p-8 shadow-2xl space-y-5">
                <div className="text-center space-y-2">
                    <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
                        <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>
                    </div>
                    <h1 className="text-2xl font-bold text-white">Create account</h1>
                    <p className="text-gray-400 text-sm">Join the conversation</p>
                </div>

                <div className="flex justify-center">
                    <button type="button" onClick={() => fileRef.current?.click()} className="relative group">
                        <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden transition group-hover:border-indigo-500/50">
                            {preview ? (
                                <img src={preview} alt="preview" className="w-full h-full object-cover" />
                            ) : (
                                <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                            )}
                        </div>
                        <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center shadow-lg">
                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        </div>
                    </button>
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
                </div>
                {errors.profile && <p className="text-red-400 text-xs text-center -mt-2">{errors.profile}</p>}
                <p className="text-gray-500 text-xs text-center -mt-3">Profile picture (optional)</p>

                <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-gray-300">First Name</label>
                        <input type="text" name="first_name" value={form.first_name} onChange={handleChange} placeholder="John"
                            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition" />
                        {errors.first_name && <p className="text-red-400 text-xs mt-1">{errors.first_name}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-gray-300">Middle Name <span className="text-gray-500 font-normal">(opt)</span></label>
                        <input type="text" name="middle_name" value={form.middle_name} onChange={handleChange} placeholder="M."
                            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition" />
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-gray-300">Last Name</label>
                        <input type="text" name="last_name" value={form.last_name} onChange={handleChange} placeholder="Doe"
                            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition" />
                        {errors.last_name && <p className="text-red-400 text-xs mt-1">{errors.last_name}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-gray-300">Username</label>
                        <input type="text" name="username" value={form.username} onChange={handleChange} placeholder="johndoe"
                            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition" />
                        {errors.username && <p className="text-red-400 text-xs mt-1">{errors.username}</p>}
                    </div>
                </div>
                <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-gray-300">Password</label>
                    <div className="relative">
                        <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                        <input type={showPw ? 'text' : 'password'} name="password" value={form.password} onChange={handleChange} placeholder="Min. 6 characters"
                            className="w-full pl-10 pr-10 py-2.5 bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition" />
                        <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                            {showPw ? (
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                            ) : (
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                            )}
                        </button>
                    </div>
                    {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password}</p>}
                </div>
                <button type="submit" className="w-full py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-semibold rounded-xl shadow-lg shadow-indigo-500/25 transition-all duration-200 hover:shadow-xl hover:shadow-indigo-500/30 active:scale-[0.98]">
                    Create Account
                </button>
                <p className="text-gray-400 text-sm text-center">
                    Already have an account?{' '}
                    <a href="/login" className="text-indigo-400 hover:text-indigo-300 font-medium transition">Sign in</a>
                </p>
            </form>
        </div>
    );
}

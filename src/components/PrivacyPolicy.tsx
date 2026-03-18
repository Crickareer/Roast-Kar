import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';

export const PrivacyPolicy: React.FC = () => {
  return (
    <div className="min-h-screen bg-black text-white p-6 font-sans">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl mx-auto"
      >
        <button 
          onClick={() => window.location.href = '/'}
          className="mb-8 flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft size={20} />
          <span>Back to App</span>
        </button>

        <h1 className="text-4xl font-bold mb-8 text-yellow-400">Privacy Policy</h1>
        
        <div className="space-y-6 text-zinc-300 leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-white mb-2">1. Introduction</h2>
            <p>Welcome to Roast Kar. We respect your privacy and are committed to protecting any information you share with us.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-2">2. Information We Collect</h2>
            <p><strong>Images:</strong> When you use the app to roast a car, we access your camera to take a photo. These images are sent to Google's Gemini AI to generate a roast.</p>
            <p><strong>Personal Data:</strong> We do NOT collect names, emails, phone numbers, or any other personally identifiable information.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-2">3. How We Use Data</h2>
            <p>The images you provide are used solely for the purpose of generating a humorous "roast" using AI. We do not store your images on our servers permanently.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-2">4. Third-Party Services</h2>
            <p>We use Google's Gemini AI to process images and generate text. By using this app, you agree to their processing of the image data for this purpose.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-2">5. Data Security</h2>
            <p>We implement industry-standard security measures to protect your data during transmission.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-2">6. Contact Us</h2>
            <p>If you have any questions about this Privacy Policy, please contact us at gaurav7x7@gmail.com.</p>
          </section>

          <p className="text-sm text-zinc-500 mt-12">Last Updated: February 26, 2026</p>
        </div>
      </motion.div>
    </div>
  );
};

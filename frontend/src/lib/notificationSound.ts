// Sound notification utility - shared across all components

let audioContext: AudioContext | null = null;
let isAudioContextInitialized = false;

export const initializeAudioContext = () => {
  if (!isAudioContextInitialized && typeof window !== 'undefined') {
    try {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      isAudioContextInitialized = true;
    } catch (error) {
      console.error('Error initializing audio context:', error);
    }
  }
};

export const playNotificationSound = () => {
  try {
    // Initialize audio context if not already done
    if (!audioContext || audioContext.state === 'closed') {
      initializeAudioContext();
    }

    if (!audioContext) {
      console.warn('Audio context not available');
      return;
    }

    // Resume audio context if suspended (required by browsers)
    if (audioContext.state === 'suspended') {
      audioContext.resume().then(() => {
        playSound();
      }).catch((error) => {
        console.error('Error resuming audio context:', error);
      });
    } else {
      playSound();
    }

    function playSound() {
      // Telegram-like notification sound - pleasant and noticeable
      const oscillator1 = audioContext!.createOscillator();
      const oscillator2 = audioContext!.createOscillator();
      const gainNode = audioContext!.createGain();

      // Create a pleasant two-tone sound like Telegram
      oscillator1.connect(gainNode);
      oscillator2.connect(gainNode);
      gainNode.connect(audioContext!.destination);

      // First tone (higher)
      oscillator1.frequency.value = 800;
      oscillator1.type = 'sine';
      
      // Second tone (lower) - creates a pleasant chime
      oscillator2.frequency.value = 600;
      oscillator2.type = 'sine';

      // Smooth volume envelope - pleasant fade
      const now = audioContext!.currentTime;
      gainNode.gain.setValueAtTime(0, now);
      gainNode.gain.linearRampToValueAtTime(0.4, now + 0.05); // Quick rise
      gainNode.gain.linearRampToValueAtTime(0.3, now + 0.15); // Slight drop
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.4); // Smooth fade

      // Start both oscillators
      oscillator1.start(now);
      oscillator2.start(now);
      
      // Stop after sound completes
      oscillator1.stop(now + 0.4);
      oscillator2.stop(now + 0.4);
    }
  } catch (error) {
    console.error('Error playing notification sound:', error);
  }
};

// Initialize audio context on user interaction (required by browsers)
if (typeof window !== 'undefined') {
  const handleUserInteraction = () => {
    initializeAudioContext();
    // Remove listeners after first interaction
    document.removeEventListener('click', handleUserInteraction);
    document.removeEventListener('touchstart', handleUserInteraction);
  };

  document.addEventListener('click', handleUserInteraction, { once: true });
  document.addEventListener('touchstart', handleUserInteraction, { once: true });
}



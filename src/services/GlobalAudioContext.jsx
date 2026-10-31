import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { fetchFromWebhook } from './patientApi';

const AudioContext = createContext();

export const useAudio = () => useContext(AudioContext);

export const AudioProvider = ({ children }) => {
    const { user } = useAuth();
    const [playlist, setPlaylist] = useState([]);
    const [currentTrack, setCurrentTrack] = useState(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [audioError, setAudioError] = useState(null);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);

    const audioRef = useRef(new Audio());

    const fetchPlaylist = async (isSilent = false) => {
        if (!isSilent) setIsLoading(true);
        setAudioError(null);
        try {
            const data = await fetchFromWebhook('audio/sessions', {
                method: 'GET',
                identity: { email: user?.email, idToken: user?.idToken },
                headers: {
                    'Authorization': `Bearer ${user?.idToken}`
                }
            });

            if (data?.success && Array.isArray(data.sessions)) {
                const allTracks = data.sessions.reduce((acc, session) => {
                    const sessionTracks = (session.tracks || []).map(t => ({
                        ...t,
                        src: t.src || t.url,
                        subtitle: t.subtitle || session.label || 'Relaxation'
                    }));
                    return [...acc, ...sessionTracks];
                }, []);
                setPlaylist(allTracks);
            } else if (data?.success && Array.isArray(data.playlist)) {
                setPlaylist(data.playlist.map(t => ({ ...t, src: t.src || t.url })));
            } else if (Array.isArray(data)) {
                setPlaylist(data.map(t => ({ ...t, src: t.src || t.url })));
            }
        } catch (err) {
            console.error('Audio sessions fetch failed:', err);
            setAudioError('Unable to load audio sessions. Please try again.');
        } finally {
            if (!isSilent) setIsLoading(false);
        }
    };

    useEffect(() => {
        if (user?.idToken) {
            fetchPlaylist();
        }
    }, [user?.idToken]);

    useEffect(() => {
        const audio = audioRef.current;

        const updateTime = () => setCurrentTime(audio.currentTime);
        const updateDuration = () => setDuration(audio.duration);
        const handleEnd = () => {
            setIsPlaying(false);
            setCurrentTime(0);
        };

        audio.addEventListener('timeupdate', updateTime);
        audio.addEventListener('loadedmetadata', updateDuration);
        audio.addEventListener('ended', handleEnd);

        return () => {
            audio.removeEventListener('timeupdate', updateTime);
            audio.removeEventListener('loadedmetadata', updateDuration);
            audio.removeEventListener('ended', handleEnd);
        };
    }, []);

    const playTrack = (track) => {
        const trackSrc = track.src || track.url;

        // Same track → toggle pause/resume. Compare by audio link: tracks from n8n
        // may have no id, and undefined === undefined would treat every track as "same".
        if (currentTrack && (currentTrack.src || currentTrack.url) === trackSrc) {
            if (isPlaying) {
                audioRef.current.pause();
                setIsPlaying(false);
            } else {
                audioRef.current.play();
                setIsPlaying(true);
            }
            return;
        }

        if (!trackSrc) {
            console.error('No audio source found for track:', track);
            return;
        }

        audioRef.current.src = trackSrc;
        audioRef.current.play().catch(err => {
            console.error('Playback failed:', err);
            setIsPlaying(false);
        });
        setCurrentTrack(track);
        setIsPlaying(true);
    };

    const togglePlay = () => {
        if (!currentTrack) return;
        if (isPlaying) {
            audioRef.current.pause();
        } else {
            audioRef.current.play();
        }
        setIsPlaying(!isPlaying);
    };

    const seek = (time) => {
        audioRef.current.currentTime = time;
        setCurrentTime(time);
    };

    const stop = () => {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        setIsPlaying(false);
    };

    const value = {
        playlist,
        currentTrack,
        isPlaying,
        isLoading,
        audioError,
        currentTime,
        duration,
        playTrack,
        togglePlay,
        stop,
        seek,
        refreshPlaylist: () => fetchPlaylist(true)
    };

    return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
};

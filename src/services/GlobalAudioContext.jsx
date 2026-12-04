import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { fetchFromWebhook } from './patientApi';

const AudioContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components -- the hook belongs with its provider
export const useAudio = () => useContext(AudioContext);

export const AudioProvider = ({ children }) => {
    const { user } = useAuth();
    const email = user?.email;
    const idToken = user?.idToken;
    const [playlist, setPlaylist] = useState([]);
    const [currentTrack, setCurrentTrack] = useState(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [audioError, setAudioError] = useState(null);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);

    const audioRef = useRef(null);
    if (audioRef.current === null && typeof Audio !== 'undefined') {
        audioRef.current = new Audio();
    }

    // A different person (or nobody, after logging out) must not see or hear the last person's session
    const [sessionOwner, setSessionOwner] = useState(email ?? null);
    if (sessionOwner !== (email ?? null)) {
        setSessionOwner(email ?? null);
        setPlaylist([]);
        setCurrentTrack(null);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        setAudioError(null);
        setIsLoading(true);
    }

    // Stop the sound itself when the person logs out or changes
    useEffect(() => {
        const audio = audioRef.current;
        return () => {
            if (!audio) return;
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        };
    }, [email]);

    const fetchPlaylist = useCallback(async (isSilent = false) => {
        if (!idToken) return;
        if (!isSilent) setIsLoading(true);
        setAudioError(null);
        try {
            const data = await fetchFromWebhook('audio/sessions', {
                method: 'GET',
                identity: { email, idToken },
                headers: {
                    'Authorization': `Bearer ${idToken}`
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
            setAudioError('Unable to Load Audio Sessions. Please Try Again.');
        } finally {
            if (!isSilent) setIsLoading(false);
        }
    }, [email, idToken]);

    useEffect(() => {
        if (idToken) fetchPlaylist();
    }, [fetchPlaylist, idToken]);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return undefined;

        const updateTime = () => setCurrentTime(audio.currentTime);
        const updateDuration = () => setDuration(audio.duration);
        const handleEnd = () => {
            setIsPlaying(false);
            setCurrentTime(0);
        };
        // A track that can't be loaded shows as stopped instead of "playing" in silence
        const handleError = () => {
            if (!audio.getAttribute('src')) return; // cleared on purpose at logout
            setIsPlaying(false);
        };
        // Keep the play/pause button in step with what the speaker is really doing
        const handlePause = () => setIsPlaying(false);
        const handlePlay = () => setIsPlaying(true);

        audio.addEventListener('timeupdate', updateTime);
        audio.addEventListener('loadedmetadata', updateDuration);
        audio.addEventListener('ended', handleEnd);
        audio.addEventListener('error', handleError);
        audio.addEventListener('pause', handlePause);
        audio.addEventListener('play', handlePlay);

        return () => {
            audio.removeEventListener('timeupdate', updateTime);
            audio.removeEventListener('loadedmetadata', updateDuration);
            audio.removeEventListener('ended', handleEnd);
            audio.removeEventListener('error', handleError);
            audio.removeEventListener('pause', handlePause);
            audio.removeEventListener('play', handlePlay);
        };
    }, []);

    const startPlayback = () => {
        audioRef.current.play().catch(err => {
            console.error('Playback failed:', err);
            setIsPlaying(false);
        });
        setIsPlaying(true);
    };

    const playTrack = (track) => {
        const trackSrc = track.src || track.url;

        // Same track → toggle pause/resume. Compare by audio link: tracks from n8n
        // may have no id, and undefined === undefined would treat every track as "same".
        if (currentTrack && (currentTrack.src || currentTrack.url) === trackSrc) {
            if (isPlaying) {
                audioRef.current.pause();
                setIsPlaying(false);
            } else {
                startPlayback();
            }
            return;
        }

        if (!trackSrc) {
            console.error('No audio source found for track:', track);
            return;
        }

        audioRef.current.src = trackSrc;
        setCurrentTrack(track);
        startPlayback();
    };

    const togglePlay = () => {
        if (!currentTrack) return;
        if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
        } else {
            startPlayback();
        }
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

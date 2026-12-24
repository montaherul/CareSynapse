import { useEffect, useRef, useState } from 'react';
import { useSession } from '../context/SessionContext.jsx';
import { createAuthenticatedSocket } from '../lib/socket.js';

export default function useAmbulanceSocket(onUpdate) {
  const { token, isAuthenticated } = useSession();
  const callbackRef = useRef(onUpdate);
  const [status, setStatus] = useState('disconnected');

  useEffect(() => {
    callbackRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setStatus('disconnected');
      return undefined;
    }

    const socket = createAuthenticatedSocket(token);

    function handleConnect() {
      setStatus('connected');
    }

    function handleDisconnect() {
      setStatus('disconnected');
    }

    function handleConnectError() {
      setStatus('error');
    }

    function handleAmbulanceUpdate(payload) {
      callbackRef.current?.(payload);
    }

    function handleReferralUpdate(payload) {
      callbackRef.current?.(payload);
    }

    function handleCapacityUpdate(payload) {
      callbackRef.current?.(payload);
    }

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('ambulance:updated', handleAmbulanceUpdate);
    socket.on('referral:updated', handleReferralUpdate);
    socket.on('capacity:updated', handleCapacityUpdate);
    socket.connect();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('ambulance:updated', handleAmbulanceUpdate);
      socket.off('referral:updated', handleReferralUpdate);
      socket.off('capacity:updated', handleCapacityUpdate);
      socket.disconnect();
    };
  }, [isAuthenticated, token]);

  return status;
}

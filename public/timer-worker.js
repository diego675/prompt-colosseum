// Temporizador en un hilo aparte: el navegador no lo frena cuando la pestaña queda en segundo plano.
self.onmessage = (e) => { const { id, ms } = e.data; setTimeout(() => self.postMessage(id), ms); };

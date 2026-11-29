/**
 * Zaślepka paczki „server-only” dla Vitesta. W aplikacji import „server-only”
 * pilnuje, by moduł nie trafił do przeglądarki; w testach (Node) nie ma czego
 * pilnować, a sama paczka nie jest zainstalowana jako zależność.
 */
export {};

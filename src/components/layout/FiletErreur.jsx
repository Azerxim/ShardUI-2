import { Component } from 'react';

// Page qui n'a pas pu se charger (hors ligne, réseau coupé) ou s'afficher : un message et un bouton au lieu d'un écran
// vide. L'erreur s'efface en changeant de page (chemin).
export default class FiletErreur extends Component {
    state = { erreur: null };

    static getDerivedStateFromError(erreur) {
        return { erreur };
    }

    componentDidUpdate(precedent) {
        if (this.state.erreur && precedent.chemin !== this.props.chemin) this.setState({ erreur: null });
    }

    render() {
        if (!this.state.erreur) return this.props.children;
        return (
            <div role="alert" className="min-h-[70vh] flex flex-col items-center justify-center gap-4 text-center px-4">
                <h1 className="text-4xl">Cette page n'a pas pu s'afficher</h1>
                <p className="opacity-80 max-w-md">
                    {navigator.onLine
                        ? "Rechargez-la ; si le problème continue, signalez-le sur le Discord."
                        : "Vous êtes hors ligne, et cette page n'a pas encore été consultée sur cet appareil."}
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                    <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Recharger la page</button>
                    <a href="/" className="btn btn-ghost">Retour à l'accueil</a>
                </div>
            </div>
        );
    }
}

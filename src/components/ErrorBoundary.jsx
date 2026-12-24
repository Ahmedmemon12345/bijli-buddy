import { Component } from 'react';
import { RotateCcw } from 'lucide-react';

// Kisi page mein ghalti ho to safed screen ke bajaye yeh nazar aata hai.
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="center">
        <h1>Yeh page nahi khul saka</h1>
        <p>Aapka save kiya hua data mehfooz hai. App dobara khol kar dekhein.</p>
        <button className="btn" onClick={() => window.location.reload()}><RotateCcw size={19} aria-hidden />App dobara kholein</button>
      </div>
    );
  }
}

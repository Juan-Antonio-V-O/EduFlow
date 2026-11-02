class SeleriumLogo extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    const size = this.getAttribute('size') || 'medium';

    // Definimos los tamaños disponibles
    const widthSizes = {
      small: '100px',
      medium: '150px',
      large: '200px'
    };

    const currentWidth = widthSizes[size] || widthSizes.medium;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .logo-container {
          display: inline-flex;
          align-items: center;
        }
        .brand-logo {
          width: ${currentWidth};
          height: auto;
          object-fit: contain;
          display: block;
        }
      </style>
      <div class="logo-container">
        <img src="../public/assets/logo.png" alt="Selerium Logo" class="brand-logo" />
      </div>
    `;
  }
}

customElements.define('selerium-logo', SeleriumLogo);
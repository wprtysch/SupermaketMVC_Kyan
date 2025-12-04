// Chatbot functionality
class Chatbot {
  constructor() {
    this.messages = [];
    this.isOpen = false;
    this.init();
  }

  init() {
    this.createChatbotUI();
    this.attachEventListeners();
    this.addWelcomeMessage();
  }

  createChatbotUI() {
    const container = document.createElement('div');
    container.className = 'chatbot-container';
    container.innerHTML = `
      <button class="chatbot-toggle" id="chatbotToggle">
        <i class="fas fa-comments"></i>
      </button>
      <div class="chatbot-window" id="chatbotWindow">
        <div class="chatbot-header">
          <div>
            <h4><i class="fas fa-robot"></i> Kyan's Assistant</h4>
            <small style="opacity: 0.9;">Always here to help!</small>
          </div>
          <button class="chatbot-close" id="chatbotClose">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <div class="chatbot-messages" id="chatbotMessages"></div>
        <div class="chatbot-input-area">
          <input type="text" class="chatbot-input" id="chatbotInput" placeholder="Type your message...">
          <button class="chatbot-send" id="chatbotSend">
            <i class="fas fa-paper-plane"></i>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(container);
  }

  attachEventListeners() {
    const toggle = document.getElementById('chatbotToggle');
    const close = document.getElementById('chatbotClose');
    const send = document.getElementById('chatbotSend');
    const input = document.getElementById('chatbotInput');

    toggle.addEventListener('click', () => this.toggleChat());
    close.addEventListener('click', () => this.toggleChat());
    send.addEventListener('click', () => this.sendMessage());
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.sendMessage();
    });
  }

  toggleChat() {
    const window = document.getElementById('chatbotWindow');
    const toggle = document.getElementById('chatbotToggle');
    this.isOpen = !this.isOpen;
    
    if (this.isOpen) {
      window.classList.add('active');
      toggle.innerHTML = '<i class="fas fa-times"></i>';
      document.getElementById('chatbotInput').focus();
    } else {
      window.classList.remove('active');
      toggle.innerHTML = '<i class="fas fa-comments"></i>';
    }
  }

  addWelcomeMessage() {
    const welcomeMsg = "Hi! 👋 I'm your shopping assistant. I can help you with:\n\n" +
      "• Finding products\n" +
      "• Order information\n" +
      "• Store policies\n" +
      "• Account help\n\n" +
      "What can I help you with today?";
    
    this.addMessage(welcomeMsg, 'bot');
    this.addQuickReplies([
      'View products',
      'Check my orders',
      'Store hours',
      'Return policy'
    ]);
  }

  addMessage(text, sender = 'bot') {
    const messagesContainer = document.getElementById('chatbotMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageDiv.innerHTML = `
      <div class="message-content">
        ${text.replace(/\n/g, '<br>')}
        <div class="message-time">${time}</div>
      </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  addQuickReplies(replies) {
    const messagesContainer = document.getElementById('chatbotMessages');
    const quickRepliesDiv = document.createElement('div');
    quickRepliesDiv.className = 'message bot';
    
    let buttonsHTML = '<div class="quick-replies">';
    replies.forEach(reply => {
      buttonsHTML += `<button class="quick-reply-btn" onclick="chatbot.handleQuickReply('${reply}')">${reply}</button>`;
    });
    buttonsHTML += '</div>';
    
    quickRepliesDiv.innerHTML = `<div class="message-content">${buttonsHTML}</div>`;
    messagesContainer.appendChild(quickRepliesDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  handleQuickReply(reply) {
    this.addMessage(reply, 'user');
    this.processMessage(reply);
  }

  showTypingIndicator() {
    const messagesContainer = document.getElementById('chatbotMessages');
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message bot';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    `;
    messagesContainer.appendChild(typingDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  hideTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) indicator.remove();
  }

  sendMessage() {
    const input = document.getElementById('chatbotInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    this.addMessage(message, 'user');
    input.value = '';
    
    this.showTypingIndicator();
    setTimeout(() => {
      this.hideTypingIndicator();
      this.processMessage(message);
    }, 800);
  }

  processMessage(message) {
    const lowerMsg = message.toLowerCase();
    let response = '';
    let quickReplies = [];

    // Product related
    if (lowerMsg.includes('product') || lowerMsg.includes('view products') || lowerMsg.includes('shop') || lowerMsg.includes('buy')) {
      response = "You can browse our products by clicking 'Shop' in the navigation menu, or <a href='/shop'>click here</a> to view all available products.";
      quickReplies = ['Check my orders', 'Return policy', 'Contact support'];
    }
    // Orders
    else if (lowerMsg.includes('order') || lowerMsg.includes('check my orders') || lowerMsg.includes('invoice') || lowerMsg.includes('receipt')) {
      response = "You can view your order history and invoices by going to 'My Orders' in the navigation menu, or <a href='/orders'>click here</a>.";
      quickReplies = ['View products', 'Return policy', 'Contact support'];
    }
    // Cart
    else if (lowerMsg.includes('cart') || lowerMsg.includes('checkout')) {
      response = "You can view your shopping cart by clicking the 'Cart' icon in the navigation menu, or <a href='/cart'>click here</a>.";
      quickReplies = ['View products', 'Check my orders'];
    }
    // Store hours
    else if (lowerMsg.includes('hours') || lowerMsg.includes('store hours') || lowerMsg.includes('open') || lowerMsg.includes('close')) {
      response = "We're open 24/7 for online shopping! 🎉 Our customer support is available Monday-Friday, 9 AM - 6 PM.";
      quickReplies = ['View products', 'Contact support'];
    }
    // Return policy
    else if (lowerMsg.includes('return') || lowerMsg.includes('refund') || lowerMsg.includes('return policy')) {
      response = "Our return policy allows returns within 30 days of purchase with original receipt. Items must be unused and in original packaging. For more details or to initiate a return, please visit our <a href='/support'>Support page</a>.";
      quickReplies = ['Contact support', 'View products'];
    }
    // Shipping
    else if (lowerMsg.includes('ship') || lowerMsg.includes('delivery') || lowerMsg.includes('deliver')) {
      response = "We offer standard shipping (3-5 business days) and express shipping (1-2 business days). Shipping costs are calculated at checkout based on your location.";
      quickReplies = ['View products', 'Check my orders'];
    }
    // Payment
    else if (lowerMsg.includes('payment') || lowerMsg.includes('pay') || lowerMsg.includes('credit card')) {
      response = "We accept all major credit cards, debit cards, and PayPal. All payments are processed securely through our encrypted payment gateway.";
      quickReplies = ['View products', 'Contact support'];
    }
    // Account
    else if (lowerMsg.includes('account') || lowerMsg.includes('profile') || lowerMsg.includes('settings')) {
      response = "You can manage your account settings by clicking 'Settings' in the navigation menu, or <a href='/settings'>click here</a>. There you can update your profile, change password, and manage notifications.";
      quickReplies = ['View products', 'Check my orders'];
    }
    // Support
    else if (lowerMsg.includes('support') || lowerMsg.includes('help') || lowerMsg.includes('contact') || lowerMsg.includes('contact support')) {
      response = "Our support team is here to help! You can submit a support ticket at our <a href='/support'>Support page</a>, and we'll get back to you as soon as possible.";
      quickReplies = ['View products', 'Check my orders'];
    }
    // Stock
    else if (lowerMsg.includes('stock') || lowerMsg.includes('available') || lowerMsg.includes('in stock')) {
      response = "Product availability is shown on each product card in our shop. If an item shows 'Out of Stock', it cannot be added to cart. Check back soon as we restock regularly!";
      quickReplies = ['View products', 'Contact support'];
    }
    // Greeting
    else if (lowerMsg.includes('hello') || lowerMsg.includes('hi') || lowerMsg.includes('hey')) {
      response = "Hello! 👋 How can I assist you today?";
      quickReplies = ['View products', 'Check my orders', 'Contact support'];
    }
    // Thanks
    else if (lowerMsg.includes('thank') || lowerMsg.includes('thanks')) {
      response = "You're welcome! 😊 Is there anything else I can help you with?";
      quickReplies = ['View products', 'Check my orders', 'Contact support'];
    }
    // Default
    else {
      response = "I'm not sure I understand. Here are some things I can help you with:\n\n" +
        "• Browse products\n" +
        "• Check order status\n" +
        "• Return policy information\n" +
        "• Store hours\n" +
        "• Contact support\n\n" +
        "What would you like to know more about?";
      quickReplies = ['View products', 'Check my orders', 'Return policy', 'Contact support'];
    }

    this.addMessage(response, 'bot');
    if (quickReplies.length > 0) {
      this.addQuickReplies(quickReplies);
    }
  }
}

// Initialize chatbot when page loads
let chatbot;
document.addEventListener('DOMContentLoaded', () => {
  chatbot = new Chatbot();
});

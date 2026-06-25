const mongoose = require('mongoose');

const interactionSchema = new mongoose.Schema({
  chatId: Number,
  gender: String,
  relationship: String,
  topic: String,
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Interaction', interactionSchema);

/* The sound of the microphone, a tenth of a second at a time (tasmee.js). */
class Mic extends AudioWorkletProcessor {
  constructor() {
    super();
    this.held = new Float32Array(Math.round(sampleRate / 10));
    this.at = 0;
  }
  process(inputs) {
    const sound = inputs[0] && inputs[0][0];
    if (!sound) return true;
    for (let i = 0; i < sound.length; i++) {
      this.held[this.at++] = sound[i];
      if (this.at < this.held.length) continue;
      this.port.postMessage(this.held, [this.held.buffer]);
      this.held = new Float32Array(Math.round(sampleRate / 10));
      this.at = 0;
    }
    return true;
  }
}
registerProcessor('tasmee-mic', Mic);

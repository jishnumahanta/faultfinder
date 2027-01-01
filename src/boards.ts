/** The practice boards: a circuit, a fault and the words around it. */
import type { Fault } from '../engine/faults.ts';
import {
  amplifier, backupSupply, bridge, coupling, divider, follower, lampDriver, lamps, lampString, lampSwitch, limiter,
  protectedLight, rectifier, sensorSupply, smoothed, toneFilter, twoStage, type Circuit,
} from './circuits.ts';

export interface Puzzle {
  id: string;
  title: string;
  level: 1 | 2 | 3;
  complaint: string;
  /** Shown after solving: which readings give the fault away. Like `about`, it may hold "{dcv a}" for this board and "{ok dcv a}" for a healthy one. */
  debrief: string;
  circuit: Circuit;
  fault: Fault;
}

export const PUZZLES: Puzzle[] = [
  {
    id: 'dark-led', title: 'One light is out', level: 1, circuit: lamps, fault: { part: 'D1', kind: 'open' },
    complaint: 'This board has two indicator lamps. The right lamp lights up. The left lamp stays dark.',
    debrief: 'A reads 5 V, but B reads 1.9 V. A full 5 V at A means that no current flows through R1, so nothing is dropped across it. The path is broken after A, so D1 is open.',
  },
  {
    id: 'dead-tap', title: 'Nothing at tap B', level: 1, circuit: divider, fault: { part: 'R2', kind: 'open' },
    complaint: 'Tap B should sit a little above 2 V. The sensor that reads it sees almost nothing.',
    debrief: 'A reads 9 V and B reads 0 V, so the whole supply voltage is across R2. With the power off, R2 reads OL instead of 2.2 kΩ. R2 is open.',
  },
  {
    id: 'backup-or', title: 'The load voltage is low', level: 1, circuit: backupSupply, fault: { part: 'D1', kind: 'open' },
    complaint: 'The main supply is connected, but the load gets much less than the usual 8.3 V.',
    debrief: 'MAIN reads 9 V, so the main supply is good. OUT reads only 5.3 V, which is the 6 V backup minus one diode drop. The main supply does not get through D1, so D1 is open.',
  },
  {
    id: 'stuck-high', title: 'The output stays high', level: 1, circuit: lampSwitch, fault: { part: 'R1', kind: 'open' },
    complaint: 'OUT should be pulled close to 0 V. It sits at the supply voltage.',
    debrief: 'BASE reads 0 V instead of 0.7 V, so no current reaches the transistor. V+ reads 5 V, and with the power off R1 reads OL instead of 10 kΩ. R1 is open.',
  },
  {
    id: 'other-light', title: 'The other light is out', level: 1, circuit: lamps, fault: { part: 'R2', kind: 'open' },
    complaint: 'Another of the same board. This time the left lamp lights up and the right lamp stays dark.',
    debrief: 'B reads {dcv b}, so no voltage arrives there. A short in D2 would also hold B near 0 V, so measure with the power off. From V+ to B the meter reads {ohm vcc b} instead of {ok ohm vcc b}. R2 is open.',
  },
  {
    id: 'dead-taps', title: 'Nothing at either tap', level: 1, circuit: divider, fault: { part: 'R1', kind: 'open' },
    complaint: 'Both taps of this divider are dead, but the supply is on.',
    debrief: 'V+ reads {dcv vcc}, but A reads {dcv a}. The voltage is lost between those two points. With the power off, R1 reads {ohm vcc a} instead of {ok ohm vcc a}. R1 is open.',
  },
  {
    id: 'string-dark', title: 'Both lamps are out', level: 1, circuit: lampString, fault: { part: 'D2', kind: 'open' },
    complaint: 'Two lamps share one path. Both are dark, although the supply is good.',
    debrief: 'A reads {dcv a}, the full supply, so no current flows and R1 loses no voltage. B is still at {dcv b}. The voltage gets as far as B and finds no way to ground, so D2 is open.',
  },
  {
    id: 'string-half', title: 'One lamp of the string is out', level: 1, circuit: lampString, fault: { part: 'D1', kind: 'short' },
    complaint: 'Two lamps share one path. The lower lamp lights up, and the upper lamp stays dark.',
    debrief: 'The same current feeds both lamps, so an open part would put out both. D2 is lit, so current passes through D1 without lighting it. A reads {dcv a} and B reads {dcv b}, so there is almost no voltage across D1. D1 is shorted.',
  },
  {
    id: 'no-power', title: 'Dead after the plug', level: 1, circuit: protectedLight, fault: { part: 'D1', kind: 'open' },
    complaint: 'The supply is plugged in the right way round, but nothing on the board works.',
    debrief: 'V+ reads {dcv vcc} and A reads {dcv a}. The supply stops at the protection diode. A healthy diode loses only about 0.7 V, so D1 is open.',
  },
  {
    id: 'dark-power-light', title: 'The power light is dark', level: 1, circuit: protectedLight, fault: { part: 'D2', kind: 'open' },
    complaint: 'The board does its job, but its power light never comes on.',
    debrief: 'A reads {dcv a}, so the board has power. B reads {dcv b}, the same as A, so no current flows through R1. A good LED would hold B at {ok dcv b}. D2 is open.',
  },
  {
    id: 'lost-sensor', title: 'The sensor has no supply', level: 1, circuit: sensorSupply, fault: { part: 'R3', kind: 'open' },
    complaint: 'The sensor at B is dead. It should get about {ok dcv b}.',
    debrief: 'A reads {dcv a}, a little higher than normal, because the sensor no longer draws current. B reads {dcv b}. The voltage is lost between A and B, so R3 is open.',
  },
  {
    id: 'blocked-tone', title: 'The tone does not get through', level: 1, circuit: coupling, fault: { part: 'C1', kind: 'open' },
    complaint: 'A tone goes in at IN. OUT sits at the right DC level, but there is no tone on it.',
    debrief: 'IN reads {acv in} AC and OUT reads {acv out} AC. The DC level at OUT is still {dcv out}, so R1 and R2 are good. The tone is lost in between, so C1 is open.',
  },
  {
    id: 'no-dc-at-all', title: 'No voltage anywhere', level: 1, circuit: smoothed, fault: { part: 'D1', kind: 'open' },
    complaint: 'The AC input is present, but this supply gives no DC at all.',
    debrief: 'IN reads {acv in} AC, but A reads {dcv a} DC and {acv a} AC. Nothing at all gets past the diode, so D1 is open.',
  },
  {
    id: 'stuck-again', title: 'Same complaint, second unit', level: 2, circuit: lampSwitch, fault: { part: 'Q1', kind: 'open' },
    complaint: 'Another of the same board: OUT stays at the supply voltage. Do not assume it is the same part.',
    debrief: 'BASE reads 5 V, so R1 is delivering voltage but no base current flows. A good base holds this point at about 0.7 V. The transistor Q1 is open.',
  },
  {
    id: 'low-tap', title: 'Both taps read low', level: 2, circuit: divider, fault: { part: 'R1', kind: 'wrong-value', factor: 10 },
    complaint: 'The board works, but A and B both read well below what they should.',
    debrief: 'A reads 2.2 V instead of 6.9 V, and B reads 0.68 V instead of 2.1 V. More voltage than normal is dropped between V+ and A. With the power off, R1 reads 10 kΩ instead of 1 kΩ.',
  },
  {
    id: 'lamp-short', title: 'The lamp never lights', level: 2, circuit: lampDriver, fault: { part: 'D1', kind: 'short' },
    complaint: 'The lamp on this board stays dark, even though the supply is on.',
    debrief: 'A reads 88 mV instead of 2 V, and C reads almost the same voltage. A lit LED has about 2 V across it, but here there is almost none. The continuity test beeps across D1, so D1 is shorted.',
  },
  {
    id: 'silent-out', title: 'No tone at the output', level: 2, circuit: toneFilter, fault: { part: 'C1', kind: 'short' },
    complaint: 'A 1 kHz tone goes in at IN. Some of it should come out at OUT. Nothing does.',
    debrief: 'IN reads 0.71 V AC, but OUT reads 0 V AC. With the power off, the continuity test beeps from OUT to GND. C1 is shorted and takes the signal to ground.',
  },
  {
    id: 'no-dc', title: 'No DC from the power board', level: 2, circuit: rectifier, fault: { part: 'D1', kind: 'short' },
    complaint: 'This board should give about 8 V DC at OUT. The DC range shows almost 0 V.',
    debrief: 'OUT reads 0 V DC but 6.4 V AC, which is the same AC voltage as IN. The signal passes to OUT in both directions, so nothing is rectified. The continuity test beeps across D1, so D1 is shorted.',
  },
  {
    id: 'ground-tap', title: 'Both points sit at zero', level: 2, circuit: sensorSupply, fault: { part: 'R2', kind: 'short' },
    complaint: 'A and B both read almost nothing, and the supply is good.',
    debrief: 'A reads {dcv a}. An open R1 would look the same, so switch off and measure. From A to GND the meter reads {ohm a gnd} instead of {ok ohm a gnd}, and the continuity test beeps. R2 is shorted.',
  },
  {
    id: 'high-sensor', title: 'The sensor gets too much', level: 2, circuit: sensorSupply, fault: { part: 'R2', kind: 'open' },
    complaint: 'The sensor reports that its supply is too high.',
    debrief: 'A reads {dcv a} instead of {ok dcv a}, so less current than normal is going to ground. With the power off, A to GND reads {ohm a gnd} instead of {ok ohm a gnd}. That is R3 and R4 alone, so R2 is open.',
  },
  {
    id: 'bridge-dead-side', title: 'One side of the bridge is dead', level: 2, circuit: bridge, fault: { part: 'R3', kind: 'open' },
    complaint: 'A is right, but B sits at 0 V.',
    debrief: 'B reads {dcv b}. Either nothing feeds B, or something ties it to ground. With the power off, B to GND reads {ohm b gnd} and does not beep, so R4 is not shorted. From V+ to B the meter reads {ohm vcc b} instead of {ok ohm vcc b}. R3 is open.',
  },
  {
    id: 'follower-dead', title: 'The follower does not follow', level: 2, circuit: follower, fault: { part: 'Q1', kind: 'open' },
    complaint: 'OUT should sit a little below the base voltage. It reads 0 V.',
    debrief: 'BASE reads {dcv base}, so R1 and R2 do their job. OUT reads {dcv out}. A good transistor would hold OUT about 0.7 V below the base, so Q1 is open.',
  },
  {
    id: 'follower-high', title: 'The output is above the base', level: 2, circuit: follower, fault: { part: 'Q1', kind: 'short' },
    complaint: 'OUT reads the full supply voltage, which is more than the circuit should ever give.',
    debrief: 'BASE reads {dcv base}, close to normal, but OUT reads {dcv out}. An emitter cannot be higher than its base in this circuit unless the supply reaches it directly. Q1 is shorted from collector to emitter.',
  },
  {
    id: 'stage-one', title: 'The output is stuck low', level: 2, circuit: twoStage, fault: { part: 'Q1', kind: 'open' },
    complaint: 'OUT should be high. It stays near 0 V.',
    debrief: 'OUT is low because Q2 is on: MID reads {dcv mid} instead of {ok dcv mid}. Q1 should pull MID down. Its base reads {dcv base}, far above the 0.7 V that a working base allows, so Q1 is open.',
  },
  {
    id: 'stage-two', title: 'The last stage is dead', level: 2, circuit: twoStage, fault: { part: 'R3', kind: 'open' },
    complaint: 'OUT should be high. It reads 0 V, and the first stage looks healthy.',
    debrief: 'BASE and MID are both normal, so Q2 is off and should leave OUT high. OUT reads {dcv out}. With the power off, V+ to OUT reads {ohm vcc out} instead of {ok ohm vcc out}. R3 is open.',
  },
  {
    id: 'one-sided', title: 'Limited on one side only', level: 2, circuit: limiter, fault: { part: 'D1', kind: 'open' },
    complaint: 'The signal at OUT should be held close to 0 V both ways. It swings too far up.',
    debrief: 'A healthy limiter gives {ok dcv out} DC at OUT. Here it gives {dcv out}, so the top half of the signal is not held. D1 carries the top half. The diode test from OUT to GND reads {diode out gnd} instead of {ok diode out gnd}, so D1 is open.',
  },
  {
    id: 'silent-amp', title: 'The amplifier is silent', level: 2, circuit: amplifier, fault: { part: 'R1', kind: 'open' },
    complaint: 'No sound passes through this stage. C sits at the full supply voltage.',
    debrief: 'C reads {dcv col}, so no current flows in the transistor. BASE reads {dcv base} instead of {ok dcv base}. A shorted R2 would do the same, but with the power off BASE to GND reads {ohm base gnd} and does not beep. Nothing feeds the base, so R1 is open.',
  },
  {
    id: 'flat-collector', title: 'The collector has collapsed', level: 2, circuit: amplifier, fault: { part: 'R3', kind: 'open' },
    complaint: 'C should rest near the middle of the supply. It reads almost nothing.',
    debrief: 'C reads {dcv col} and E reads {dcv emit}, so the transistor gets almost no current from above. The base is pulled down to {dcv base}. With the power off, V+ to C reads {ohm vcc col} instead of {ok ohm vcc col}. R3 is open.',
  },
  {
    id: 'lost-level', title: 'The tone is there, the level is not', level: 2, circuit: coupling, fault: { part: 'R1', kind: 'open' },
    complaint: 'The tone reaches OUT, but it should swing around {ok dcv out}. It swings around 0 V.',
    debrief: 'OUT reads {acv out} AC, which is right, but {dcv out} DC. A shorted C1 would also do this, so switch off. IN to OUT does not beep, so C1 is not shorted. From V+ to OUT the meter reads {ohm vcc out} instead of {ok ohm vcc out}. R1 is open.',
  },
  {
    id: 'dim-lamp', title: 'The lamp is dim', level: 3, circuit: lampDriver, fault: { part: 'R1', kind: 'wrong-value', factor: 10 },
    complaint: 'The lamp lights, but it is weaker than on a good board.',
    debrief: 'C reads 1.7 V instead of 71 mV, so the transistor is not fully on. BASE still reads about 0.7 V, and a weak transistor would give the same voltages. With the power off, R1 reads 100 kΩ instead of 10 kΩ, so too little base current is the cause.',
  },
  {
    id: 'unbalanced', title: 'The bridge is out of balance', level: 3, circuit: bridge, fault: { part: 'R4', kind: 'wrong-value', factor: 0.1 },
    complaint: 'A and B should read the same voltage. There are several volts between them.',
    debrief: 'A reads 6.2 V, which is normal, but B reads 1.6 V. A wrong R3 could give the same voltage, so measure with the power off. From B to GND the meter reads 1.9 kΩ instead of 8.3 kΩ, so R4 has a value that is too low.',
  },
  {
    id: 'more-ripple', title: 'The supply is noisy', level: 3, circuit: rectifier, fault: { part: 'C1', kind: 'leaky', ohms: 4700 },
    complaint: 'Equipment powered from OUT picks up a hum. The DC voltage looks only a little low.',
    debrief: 'OUT reads 0.6 V AC of ripple instead of 0.22 V, and 7.4 V DC instead of 8 V. With the power off, OUT to GND reads 3.2 kΩ instead of the 10 kΩ of the load. A good capacitor does not pass DC, so C1 is leaking.',
  },
  {
    id: 'hot-lamps', title: 'The lamps are far too bright', level: 3, circuit: lampString, fault: { part: 'R1', kind: 'wrong-value', factor: 0.1 },
    complaint: 'Both lamps light up, but they are very bright and get hot.',
    debrief: 'A reads {dcv a} and B reads {dcv b}, both a little high. An LED hides a large change of current behind a small change of voltage. With the power off, R1 reads {ohm vcc a} instead of {ok ohm vcc a}, so about ten times too much current flows.',
  },
  {
    id: 'sagging-follower', title: 'The output sags', level: 3, circuit: follower, fault: { part: 'Q1', kind: 'wrong-value', factor: 0.1 },
    complaint: 'OUT works, but it is about a volt lower than on a good board.',
    debrief: 'BASE reads {dcv base} instead of {ok dcv base}, so the transistor draws too much current from the divider. A load ten times too heavy would do the same, but with the power off OUT to GND reads {ohm out gnd}, which is right. The gain of Q1 is too low.',
  },
  {
    id: 'cut-off', title: 'Cut off, but the base is fine', level: 3, circuit: amplifier, fault: { part: 'R4', kind: 'open' },
    complaint: 'C sits at the full supply voltage, yet the base voltage looks normal.',
    debrief: 'BASE reads {dcv base}, so R1 and R2 are good. C reads {dcv col}, so no current flows. E reads {dcv emit}, not 0 V, so the base still reaches the emitter and Q1 is not open. With the power off, E to GND reads {ohm emit gnd} instead of {ok ohm emit gnd}. R4 is open.',
  },
  {
    id: 'over-biased', title: 'Too much bias', level: 3, circuit: amplifier, fault: { part: 'R2', kind: 'open' },
    complaint: 'The sound is badly distorted. C and E sit almost at the same voltage.',
    debrief: 'BASE reads {dcv base} instead of {ok dcv base}, so the transistor is fully on: C reads {dcv col} and E reads {dcv emit}. With the power off, BASE to GND reads {ohm base gnd} instead of {ok ohm base gnd}. R2 is open and no longer holds the base down.',
  },
  {
    id: 'drifting-level', title: 'The level has drifted', level: 3, circuit: coupling, fault: { part: 'C1', kind: 'leaky', ohms: 4700 },
    complaint: 'The tone is fine, but the DC level at OUT is about half of what it should be.',
    debrief: 'OUT reads {dcv out} DC instead of {ok dcv out}. R1 and R2 could cause that, but there is another path: with the power off, IN to OUT reads {ohm in out}, where a good board reads {ok ohm in out}. A good capacitor passes no steady current, so C1 is leaking.',
  },
  {
    id: 'hum-is-back', title: 'The hum is back', level: 3, circuit: smoothed, fault: { part: 'C2', kind: 'open' },
    complaint: 'The DC voltage at OUT is right, but the equipment hums.',
    debrief: 'OUT reads {dcv out} DC, which is normal, but {acv out} AC instead of {ok acv out}. A reads {acv a} AC, which is close to normal, so D1 and C1 are good. The second smoothing step is missing, so C2 is open.',
  },
  {
    id: 'half-output', title: 'Only half the output', level: 3, circuit: smoothed, fault: { part: 'R1', kind: 'wrong-value', factor: 10 },
    complaint: 'The load gets about half of its usual voltage.',
    debrief: 'A reads {dcv a}, slightly high, so the supply is lightly loaded. OUT reads {dcv out} instead of {ok dcv out}, so too much voltage is lost between A and OUT. With the power off, R1 reads {ohm a out} instead of {ok ohm a out}.',
  },
  {
    id: 'stage-two-again', title: 'The last stage, second unit', level: 3, circuit: twoStage, fault: { part: 'Q2', kind: 'short' },
    complaint: 'Another of the same board: OUT reads 0 V and the first stage looks healthy. Do not assume it is the same part.',
    debrief: 'MID reads {dcv mid}, so Q2 gets no base current and should be off. OUT still reads {dcv out}. With the power off, V+ to OUT reads {ohm vcc out}, which is right, but the continuity test beeps from OUT to GND. Q2 is shorted.',
  },
];

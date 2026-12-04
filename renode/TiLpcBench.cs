// SPDX-License-Identifier: GPL-3.0-only
// Renode inspection peripheral for the Artificial Voice project's TI LPC model.
// The lattice arithmetic derives from the BSD-3-Clause MAME implementation.
// See ../speak-spell/vendor/mame-LICENSE and README.md for fidelity boundaries.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using Antmicro.Renode.Peripherals.Bus;
using Antmicro.Renode.Core;
using Antmicro.Renode.Peripherals.Timers;

namespace Antmicro.Renode.Peripherals.Sound
{
    public interface ITiSerialSpeechMemory : Antmicro.Renode.Peripherals.IPeripheral
    {
        int CapacityBytes { get; }
        void AddressNibble(int nibble);
        void DummyRead();
        int ReadSerialBit();
    }

    public sealed class TiLpcBench : IDoubleWordPeripheral, IKnownSize
    {
        public TiLpcBench(IMachine machine)
        {
            sampleTimer = new LimitTimer(machine.ClockSource, 8000, this, "speech-sample", limit: 1, eventEnabled: true);
            sampleTimer.LimitReached += () => ClockSamples(1);
            Reset();
        }

        public bool UseVirtualTime
        {
            get { return useVirtualTime; }
            set { useVirtualTime = value; sampleTimer.Enabled = value && Talking; }
        }

        public long Size { get { return 0x20; } }
        public bool Talking { get; private set; }
        public int RomBitPosition { get { return bitPosition; } }
        public int SamplesGenerated { get { return samples.Count; } }
        public int FrameNumber { get { return frameNumber; } }
        public int Ctl { get { return ctl; } }
        public int Pdc { get { return pdc; } }
        public ITiSerialSpeechMemory SerialMemory { get; set; }

        public void LoadRom(string path)
        {
            var bytes = File.ReadAllBytes(path);
            if(bytes.Length == 0 || bytes.Length > 32768)
            {
                throw new ArgumentException("The bench accepts 1 through 32768 speech ROM bytes.");
            }
            rom = bytes;
            Reset();
        }

        public void Reset()
        {
            Talking = false;
            sampleTimer.Reset();
            ctl = 0;
            pdc = 0;
            address = 0;
            addressNibble = 0;
            awaitingAddress = false;
            pendingDummy = false;
            bitPosition = 0;
            phase = 0;
            random = 0x1fff;
            frameSample = 200;
            frameNumber = 0;
            lastExcitation = 0;
            currentEnergy = 0;
            currentPitch = 0;
            targetEnergy = 0;
            targetPitch = 0;
            oldEnergy = 0;
            oldPitch = 0;
            outputState = 0;
            readBuffer = 0;
            Array.Clear(currentK, 0, currentK.Length);
            Array.Clear(targetK, 0, targetK.Length);
            Array.Clear(memory, 0, memory.Length);
            Array.Clear(forward, 0, forward.Length);
            samples.Clear();
            trace.Clear();
            trace.Add("sample,event,rom_bit,ctl,pdc,frame,energy,pitch,k1,k2,k3,k4,k5,k6,k7,k8,k9,k10,excitation,lattice,pcm16,u0,u1,u2,u3,u4,u5,u6,u7,u8,u9,u10,x0,x1,x2,x3,x4,x5,x6,x7,x8,x9");
            AddTrace("reset", 0, 0, 0);
        }

        // CTL1 is the low bit. Commands use CTL8/CTL4/CTL2; CTL1 is ignored.
        public void WriteCtl(uint value)
        {
            ctl = (int)(value & 15);
            AddTrace("ctl", 0, 0, 0);
        }

        public uint ReadCtl()
        {
            if(outputState == 2) return Talking ? 1u : 0u;
            if(outputState == 4) return (uint)readBuffer;
            return (uint)ctl;
        }

        public void SetPdc(uint value)
        {
            int next = (int)(value & 1);
            bool falling = pdc == 1 && next == 0;
            pdc = next;
            AddTrace("pdc", 0, 0, 0);
            if(!falling) return;
            if(outputState != 0)
            {
                outputState = outputState == 1 ? 2 : outputState == 3 ? 4 : 0;
                return;
            }
            if(awaitingAddress)
            {
                // Address nibbles arrive least-significant first on CTL.
                SerialMemory?.AddressNibble(ctl);
                int shift = addressNibble * 4;
                address = (address & ~(15 << shift)) | (ctl << shift);
                addressNibble = (addressNibble + 1) % 4;
                bitPosition = address * 8;
                pendingDummy = true;
                awaitingAddress = false;
                AddTrace("address", 0, 0, 0);
                return;
            }
            switch(ctl & 14)
            {
                case 0: Reset(); break;
                case 2: awaitingAddress = true; break;
                case 4: outputState = 3; break;
                case 8:
                    if(pendingDummy) { ConsumeDummyRead(); break; }
                    readBuffer = ((readBuffer >> 1) | (ReadBits(1) << 3)) & 15;
                    break;
                case 10: BeginSpeech(); break;
                case 14: outputState = 1; break;
                default:
                    throw new NotSupportedException("SPKSLOW and READ BRANCH await chip-cycle implementation.");
            }
        }

        // Host-controlled sampling makes every intermediate state inspectable.
        // The input is a count of 8 kHz samples, not master-clock cycles.
        public void ClockSamples(int count)
        {
            if(count < 0 || count > 960000) throw new ArgumentOutOfRangeException("count");
            for(int i = 0; i < count && Talking; i++)
            {
                if(frameSample >= 200 && !ReadFrame()) break;
                int subframe = frameSample * 8 / 200;
                if(frameSample == subframe * 25)
                {
                    int shift = Interpolation[(subframe + 1) % 8];
                    currentEnergy += (targetEnergy - currentEnergy) >> shift;
                    currentPitch += (targetPitch - currentPitch) >> shift;
                    for(int k = 0; k < 10; k++) currentK[k] += (targetK[k] - currentK[k]) >> shift;
                    AddTrace("interpolation", 0, 0, 0);
                }
                int excitation;
                if(targetPitch > 0)
                {
                    int chirpByte = Chirp[Math.Min(phase, 51)];
                    excitation = chirpByte > 127 ? chirpByte - 256 : chirpByte;
                    phase = phase + 1 >= Math.Max(1, currentPitch) ? 0 : phase + 1;
                }
                else
                {
                    excitation = (random & 1) != 0 ? -64 : 64;
                    phase = 0;
                }
                for(int clock = 0; clock < 20; clock++)
                {
                    int feedback = ((random >> 12) ^ (random >> 3) ^ (random >> 2) ^ random) & 1;
                    random = ((random << 1) | feedback) & 0x1fff;
                }
                lastExcitation = excitation;
                forward[10] = Multiply(currentEnergy, excitation << 6);
                for(int k = 9; k >= 0; k--) forward[k] = forward[k + 1] - Multiply(currentK[k], memory[k]);
                for(int k = 9; k > 0; k--) memory[k] = memory[k - 1] + Multiply(currentK[k - 1], forward[k - 1]);
                memory[0] = forward[0];
                int lattice = ((forward[0] + 16384) & 32767) - 16384;
                int clipped = Math.Max(-2048, Math.Min(2047, lattice)) & ~15;
                short pcm = (short)((clipped << 4) | ((clipped & 0x7f0) >> 3) | ((clipped & 0x400) >> 10));
                AddTrace("sample", excitation, lattice, pcm);
                samples.Add(pcm);
                frameSample++;
            }
        }

        public string Inspect()
        {
            return String.Format(CultureInfo.InvariantCulture,
                "CTL=0x{0:X1} PDC={1} TALK={2} ROM-bit={3} sample={4} frame={5} energy={6} pitch-period={7} K=[{8}]",
                ctl, pdc, Talking ? 1 : 0, bitPosition, samples.Count, frameNumber,
                currentEnergy, currentPitch, String.Join(",", currentK));
        }

        // Snapshot transport for the interactive browser. All values are read
        // from this Renode peripheral after its current sample step.
        public void ExportSnapshot(string path, int firstSample)
        {
            File.WriteAllText(path, SnapshotJson(firstSample));
        }

        public string SnapshotJson(int firstSample)
        {
            firstSample = Math.Max(0, Math.Min(firstSample, samples.Count));
            var json = new StringBuilder();
            json.Append("{");
            json.AppendFormat(CultureInfo.InvariantCulture,
                "\"sample\":{0},\"rom_bit\":{1},\"frame\":{2},\"energy\":{3},\"pitch\":{4},\"ctl\":{5},\"pdc\":{6},\"talking\":{7},",
                samples.Count, bitPosition, frameNumber, currentEnergy, currentPitch, ctl, pdc, Talking ? "true" : "false");
            for(int i = 0; i < 10; i++) json.AppendFormat(CultureInfo.InvariantCulture, "\"k{0}\":{1},\"x{2}\":{3},", i + 1, currentK[i], i, memory[i]);
            for(int i = 0; i < 11; i++) json.AppendFormat(CultureInfo.InvariantCulture, "\"u{0}\":{1},", i, forward[i]);
            json.AppendFormat(CultureInfo.InvariantCulture, "\"lattice\":{0},\"excitation\":{1},\"pcm16\":{2},\"firstSample\":{3},\"pcm\":[", forward[0], lastExcitation, samples.Count > 0 ? samples[samples.Count-1] : 0, firstSample);
            for(int i = firstSample; i < samples.Count; i++)
            {
                if(i > firstSample) json.Append(',');
                json.Append(samples[i].ToString(CultureInfo.InvariantCulture));
            }
            json.Append("]}");
            return json.ToString();
        }

        public void SaveWave(string path)
        {
            using(var writer = new BinaryWriter(File.Create(path)))
            {
                writer.Write(Encoding.ASCII.GetBytes("RIFF"));
                writer.Write(36 + samples.Count * 2);
                writer.Write(Encoding.ASCII.GetBytes("WAVEfmt "));
                writer.Write(16); writer.Write((short)1); writer.Write((short)1);
                writer.Write(8000); writer.Write(16000); writer.Write((short)2); writer.Write((short)16);
                writer.Write(Encoding.ASCII.GetBytes("data")); writer.Write(samples.Count * 2);
                foreach(short sample in samples) writer.Write(sample);
            }
        }

        public void SaveTrace(string path) { File.WriteAllLines(path, trace); }

        // These addresses belong to an explicit inspection adapter. The original
        // TMC0281 used pins, and had no memory-mapped register addresses.
        public uint ReadDoubleWord(long offset)
        {
            switch(offset)
            {
                case 0: return ReadCtl();
                case 4: return (uint)pdc;
                case 8: return Talking ? 1u : 0u;
                case 12: return (uint)bitPosition;
                case 16: return (uint)samples.Count;
                case 20: return (uint)frameNumber;
                default: throw new ArgumentOutOfRangeException("offset");
            }
        }
        public void WriteDoubleWord(long offset, uint value)
        {
            switch(offset)
            {
                case 0: WriteCtl(value); break;
                case 4: SetPdc(value); break;
                case 16: ClockSamples(checked((int)value)); break;
                default: throw new ArgumentOutOfRangeException("offset");
            }
        }

        private void BeginSpeech()
        {
            if((SerialMemory?.CapacityBytes ?? rom.Length) == 0) throw new InvalidOperationException("Load speech ROM first.");
            if(Talking) throw new InvalidOperationException("Reset before starting another phrase.");
            if(pendingDummy) ConsumeDummyRead();
            Talking = true;
            sampleTimer.Enabled = useVirtualTime;
            frameSample = 200;
            AddTrace("speak", 0, 0, 0);
        }

        private void ConsumeDummyRead()
        {
            SerialMemory?.DummyRead();
            pendingDummy = false;
        }

        private int ReadBits(int count)
        {
            if(bitPosition + count > (SerialMemory?.CapacityBytes ?? rom.Length) * 8)
            {
                Talking = false;
                sampleTimer.Enabled = false;
                throw new InvalidOperationException("Truncated speech data at ROM bit " + bitPosition);
            }
            int value = 0;
            for(int i = 0; i < count; i++)
            {
                int bit = SerialMemory != null ? SerialMemory.ReadSerialBit() : (rom[bitPosition >> 3] >> (bitPosition & 7)) & 1;
                value = (value << 1) | bit;
                bitPosition++;
            }
            return value;
        }

        private bool ReadFrame()
        {
            int energyIndex = ReadBits(4);
            if(energyIndex == 15)
            {
                Talking = false;
                sampleTimer.Enabled = false;
                AddTrace("stop-frame", 0, 0, 0);
                return false;
            }
            oldEnergy = targetEnergy;
            oldPitch = targetPitch;
            targetEnergy = Energy[energyIndex];
            targetPitch = 0;
            if(energyIndex != 0)
            {
                int repeat = ReadBits(1);
                int pitchIndex = ReadBits(5);
                targetPitch = Pitch[pitchIndex];
                if(repeat == 0)
                {
                    for(int k = 0; k < (pitchIndex != 0 ? 10 : 4); k++) targetK[k] = K[k][ReadBits(KBits[k])];
                }
                if(pitchIndex == 0) Array.Clear(targetK, 4, 6);
            }
            if(frameNumber == 0 || oldEnergy == 0 || (oldPitch > 0) != (targetPitch > 0))
            {
                currentEnergy = targetEnergy;
                currentPitch = targetPitch;
                Array.Copy(targetK, currentK, 10);
                phase = 0;
            }
            frameNumber++;
            frameSample = 0;
            AddTrace("frame", 0, 0, 0);
            return true;
        }
        private static int Multiply(int coefficient, int sample)
        {
            coefficient = ((coefficient + 512) & 1023) - 512;
            sample = ((sample + 16384) & 32767) - 16384;
            return (coefficient * sample) >> 9;
        }
        private void AddTrace(string kind, int excitation, int lattice, int pcm)
        {
            trace.Add(String.Join(",", new object[] {
                samples.Count, kind, bitPosition, ctl, pdc, frameNumber, currentEnergy, currentPitch,
                String.Join(",", currentK), excitation, lattice, pcm, String.Join(",", forward), String.Join(",", memory)
            }));
        }
        private readonly LimitTimer sampleTimer;
        private bool useVirtualTime;
        private byte[] rom = new byte[0];
        private readonly List<short> samples = new List<short>();
        private readonly List<string> trace = new List<string>();
        private readonly int[] memory = new int[10];
        private readonly int[] forward = new int[11];
        private readonly int[] currentK = new int[10];
        private readonly int[] targetK = new int[10];
        private int ctl, pdc, address, addressNibble, bitPosition, phase, random;
        private int frameSample, frameNumber, currentEnergy, currentPitch, targetEnergy, targetPitch, oldEnergy, oldPitch;
        private int outputState, readBuffer;
        private bool awaitingAddress, pendingDummy;
        private int lastExcitation;
        private static readonly int[] Energy = { 0, 0, 1, 1, 2, 3, 5, 7, 10, 15, 21, 30, 43, 61, 86, 0 };
        private static readonly int[] Pitch = { 0, 41, 43, 45, 47, 49, 51, 53, 55, 58, 60, 63, 66, 70, 73, 76, 79, 83, 87, 90, 94, 99, 103, 107, 112, 118, 123, 129, 134, 140, 147, 153 };
        private static readonly int[] KBits = { 5, 5, 4, 4, 4, 4, 4, 3, 3, 3 };
        private static readonly int[] Chirp = { 0, 42, 212, 50, 178, 18, 37, 20, 2, 225, 197, 2, 95, 90, 5, 15, 38, 252, 165, 165, 214, 221, 220, 252, 37, 43, 34, 33, 15, 255, 248, 238, 237, 239, 247, 246, 250, 0, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 };
        private static readonly int[] Interpolation = { 0, 3, 3, 3, 2, 2, 1, 1 };
        private static readonly int[][] K = {
            new int[] { -501, -497, -493, -488, -480, -471, -460, -446, -427, -405, -378, -344, -305, -259, -206, -148, -86, -21, 45, 110, 171, 227, 277, 320, 357, 388, 413, 434, 451, 464, 474, 498 },
            new int[] { -349, -328, -305, -280, -252, -223, -192, -158, -124, -88, -51, -14, 23, 60, 97, 133, 167, 199, 230, 259, 286, 310, 333, 354, 372, 389, 404, 417, 429, 439, 449, 506 },
            new int[] { -397, -365, -327, -282, -229, -170, -104, -36, 35, 104, 169, 228, 281, 326, 364, 396 },
            new int[] { -369, -334, -293, -245, -191, -131, -67, -1, 64, 128, 188, 243, 291, 332, 367, 397 },
            new int[] { -319, -286, -250, -211, -168, -122, -74, -25, 24, 73, 121, 167, 210, 249, 285, 318 },
            new int[] { -290, -252, -209, -163, -114, -62, -9, 44, 97, 147, 194, 238, 278, 313, 344, 371 },
            new int[] { -291, -256, -216, -174, -128, -80, -31, 19, 69, 117, 163, 206, 246, 283, 316, 345 },
            new int[] { -218, -133, -38, 59, 152, 235, 305, 361 },
            new int[] { -226, -157, -82, -3, 76, 151, 220, 280 },
            new int[] { -179, -122, -61, 1, 62, 123, 179, 231 },
        };
    }
}

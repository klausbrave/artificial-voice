// SPDX-License-Identifier: BSD-3-Clause
// Command logic adapted from MAME tms6100.cpp, copyright hap and Couriersud.
using System;
using System.IO;
using Antmicro.Renode.Peripherals;
using Antmicro.Renode.Peripherals.Bus;
using Antmicro.Renode.Core;
using Antmicro.Renode.Peripherals.Sound;

namespace Antmicro.Renode.Peripherals.Memory
{
    // Shared serial bus with up to sixteen separately populated 16 KiB VSM banks.
    // Tracks the documented command edges; propagation delays remain idealized.
    public sealed class Tms6100Bus : IDoubleWordPeripheral, IKnownSize, ITiSerialSpeechMemory
    {
        public Tms6100Bus() { Reset(); }
        // Host inspection window, separate from the physical serial pins.
        public long Size { get { return 0x20; } }
        public uint ReadDoubleWord(long offset)
        {
            switch(offset) { case 0: return (uint)Address; case 4: return Data ? 1u : 0u; case 8: return (uint)count; default: return 0; }
        }
        public void WriteDoubleWord(long offset, uint value)
        {
            switch(offset) { case 0: SetClock(value != 0); break; case 4: M0 = (int)value & 1; break; case 8: M1 = (int)value & 1; break; case 12: Add = (int)value & 15; break; default: throw new ArgumentOutOfRangeException("offset"); }
        }

        public int Address { get; private set; }
        public int BitCount { get { return count; } }
        public bool Data { get { return (data & 8) != 0; } }
        public bool Driving { get { return banks[(Address >> 14) & 15] != null; } }
        public int LastCommand { get { return previousCommand; } }
        public int M0 { get; set; }
        public int M1 { get; set; }
        public int Add { get; set; }
        public bool ChipSelect { get; set; }
        public bool ClockMask { get; set; }
        public long ClockEdges { get; private set; }
        public int CapacityBytes { get; private set; }

        // The chip samples the mode pins at a falling ROMCLK edge. The serial
        // address load starts after a transfer and ends with a dummy transfer.
        public void AddressNibble(int nibble)
        {
            if(previousCommand == 0) Cycle(1, 0, 0);
            Cycle(0, 1, nibble);
        }
        public void DummyRead() { Cycle(1, 0, 0); }
        public int ReadSerialBit()
        {
            Cycle(1, 0, 0);
            return Data ? 1 : 0;
        }
        public void LoadBank(int bank, string path)
        {
            if(bank < 0 || bank >= 16) throw new ArgumentOutOfRangeException("bank");
            byte[] bytes = File.ReadAllBytes(path);
            if(bytes.Length != 16384) throw new ArgumentException("A VSM bank contains exactly 16384 bytes.");
            banks[bank] = bytes;
            CapacityBytes = Math.Max(CapacityBytes, (bank + 1) * 16384);
        }
        public void Reset()
        {
            Address = count = shift = data = previousMode = previousCommand = 0;
            M0 = M1 = Add = 0;
            ChipSelect = true;
            ClockMask = false;
            clock = false;
            ClockEdges = 0;
        }
        public void SetClock(bool value)
        {
            if(clock && !ClockMask && !value)
            {
                ClockEdges++;
                if(ChipSelect)
                {
                    int mode = ((M1 & 1) << 1) | (M0 & 1);
                    if((mode & ~previousMode & 3) != 0) ExecuteCommand(mode);
                    previousMode = mode;
                }
            }
            clock = value;
        }
        public void Cycle(int m0, int m1, int addressNibble)
        {
            M0 = m0 & 1;
            M1 = m1 & 1;
            Add = addressNibble & 15;
            SetClock(true);
            SetClock(false);
            M0 = M1 = 0;
            SetClock(true);
            SetClock(false);
        }
        public string Inspect()
        {
            return "address=" + Address + " bank=" + ((Address >> 14) & 15) + " bit=" + count + " DATA=" + (Data ? 1 : 0) + " drive=" + (Driving ? 1 : 0) + " command=" + previousCommand + " edges=" + ClockEdges;
        }
        public string SnapshotJson()
        {
            return "{\"address\":" + Address + ",\"bank\":" + (Address >> 14) +
                ",\"bit\":" + count + ",\"data\":" + (Data ? 1 : 0) +
                ",\"driving\":" + (Driving ? "true" : "false") +
                ",\"command\":" + LastCommand + ",\"edges\":" + ClockEdges +
                ",\"windows\":[" + Window(0) + "," + Window(1) + "]}";
        }
        private string Window(int bank)
        {
            int start = (bank << 14) | (Address & 0x3ff0);
            var bytes = new int[16];
            for(int i = 0; i < bytes.Length; i++) bytes[i] = ReadByte(start + i);
            return "[" + String.Join(",", bytes) + "]";
        }
        private byte ReadByte(int address)
        {
            byte[] bank = banks[(address >> 14) & 15];
            return bank == null ? (byte)0 : bank[address & 16383];
        }
        private void ExecuteCommand(int command)
        {
            switch(command)
            {
                case 1: // Transfer bit, least-significant bit first.
                    if(previousCommand == 2) count = 0;
                    else
                    {
                        if(count == 0) shift = ReadByte(Address);
                        else shift = (shift >> 1) | ((shift << 7) & 128);
                        data = (shift << 3) & 8;
                        count = (count + 1) & 7;
                        if(count == 0) Address = (Address + 1) & 0x3ffff;
                    }
                    break;
                case 2: // Load address, following a transfer-bit command.
                    if(previousCommand == 1)
                    {
                        Address = (Address & ~15) | (Add & 15);
                        count = 0;
                    }
                    else if(previousCommand == 2)
                    {
                        if(count < 4)
                        {
                            int bits = 4 * (count + 1);
                            Address = (Address & ~(15 << bits)) | ((Add & 15) << bits);
                            Address &= 0x3ffff;
                        }
                        count = (count + 1) & 7;
                    }
                    break;
                case 3: // Read and branch is accepted after address load or a complete byte.
                    if(previousCommand == 2 || (previousCommand == 1 && count == 0))
                    {
                        count = 0;
                        int target = ReadByte(Address);
                        Address = (Address + 1) & 0x3ffff;
                        target |= ReadByte(Address) << 8;
                        Address = (Address & ~0x3fff) | (target & 0x3fff);
                    }
                    break;
            }
            previousCommand = command;
        }
        private readonly byte[][] banks = new byte[16][];
        private int count, shift, data, previousMode, previousCommand;
        private bool clock;
    }
}

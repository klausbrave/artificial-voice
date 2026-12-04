// SPDX-License-Identifier: BSD-3-Clause
// TMS0270 datapath derived from MAME's tms1k_base, tms0980 and tms0270.
// Original MAME CPU implementation copyright hap. See LICENSE-MAME-CPU.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using Antmicro.Renode.Core;
using Antmicro.Renode.Peripherals.Bus;
using Antmicro.Renode.Peripherals;
using Antmicro.Renode.Peripherals.Timers;
using Antmicro.Renode.Peripherals.Sound;

namespace Antmicro.Renode.Peripherals.CPU
{
    // A six-phase functional controller peripheral. It is deliberately not an
    // ICPU implementation until debugger/execution integration is validated.
    public sealed class Tms0270Controller : IDoubleWordPeripheral, IKnownSize
    {
        public Tms0270Controller(IMachine machine)
        {
            timer = new LimitTimer(machine.ClockSource, 320000, this, "controller-phase", limit: 1, eventEnabled: true);
            timer.LimitReached += () => StepCycles(1);
            Reset();
        }
        // Host inspection window. These are not addresses in the 4-bit CPU's RAM.
        public long Size { get { return 0x20; } }
        public uint ReadDoubleWord(long offset)
        {
            switch(offset)
            {
                case 0: return (uint)romAddress;
                case 4: return (uint)a;
                case 8: return (uint)x;
                case 12: return (uint)y;
                case 16: return (uint)r;
                case 20: return (uint)o;
                case 24: return (uint)Cycles;
                default: return 0;
            }
        }
        public void WriteDoubleWord(long offset, uint value)
        {
            if(offset != 24) throw new ArgumentException("Only phase-step offset 24 is writable.");
            StepCycles(checked((int)value));
        }
        public TiLpcBench Speech { get; set; }
        public bool Enabled { get { return timer.Enabled; } set { RequireConfiguration(); timer.Enabled = value; } }
        public bool PowerOff { get; private set; }
        public uint KeyboardInputs { get; set; }
        public int Accumulator { get { return a; } }
        public int X { get { return x; } }
        public int Y { get { return y; } }
        public int ProgramCounter { get { return pc; } }
        public int ProgramAddress { get { return romAddress; } }
        public int Opcode { get { return opcode; } }
        public int Phase { get { return phase; } }
        public uint R { get { return (uint)r; } }
        public uint O { get { return (uint)o; } }
        public int Status { get { return status; } }
        public long Cycles { get; private set; }
        public event Action<int> CtlChanged;
        public event Action<int> PdcChanged;
        public event Action<int> RChanged;
        public event Action<int> OChanged;

        public void LoadConfiguration(string programFile, string instructionPlaFile, string microPlaFile, string outputPlaFile)
        {
            byte[] bytes = File.ReadAllBytes(programFile);
            if(bytes.Length != 4096) throw new ArgumentException("Program must contain 2048 little-endian 9-bit words (4096 bytes).");
            var nextProgram = new int[2048];
            for(int index = 0; index < nextProgram.Length; index++)
            {
                nextProgram[index] = bytes[index * 2] | bytes[index * 2 + 1] << 8;
                if(nextProgram[index] > 511) throw new ArgumentException("Program word exceeds 9 bits at " + index);
            }
            int[] nextInstruction = BerkeleyPla.Load(instructionPlaFile, 9, 22);
            int[] nextMicro = BerkeleyPla.Load(microPlaFile, 6, 22);
            int[] nextOutput = BerkeleyPla.Load(outputPlaFile, 6, 16);
            program = nextProgram;
            instructionPla = nextInstruction;
            microPla = nextMicro;
            outputPla = nextOutput;
            PowerCycle();
        }
        public void PowerCycle()
        {
            Array.Clear(ram, 0, ram.Length);
            a = x = y = sr = ramAddress = romAddress = 0;
            carryOut = outputLatch = outputLow = outputPrevious = 0;
            p = n = carryIn = adder = ramIn = damIn = 0;
            Reset();
        }
        public void Reset()
        {
            timer.Enabled = false;
            pa = pb = 15;
            pc = 0;
            eac = branchLatch = addLatch = status = callLatch = 0;
            opcode = constant = phase = 0;
            micro = 0;
            fixedOperation = 0;
            r = o = previousR = ctlOutput = chipSelect = ctlDirection = 0;
            pdc = -1;
            outputLow = outputLatch = outputPrevious = 0;
            PowerOff = false;
            Cycles = 0;
            RChanged?.Invoke(0);
            OChanged?.Invoke(0);
        }
        public int ReadRam(int address)
        {
            if(address < 0 || address > 255) throw new ArgumentOutOfRangeException("address");
            return ram[RamIndex(address)];
        }
        public void WriteRam(int address, int value)
        {
            if(address < 0 || address > 255 || value < 0 || value > 15) throw new ArgumentOutOfRangeException();
            ram[RamIndex(address)] = value;
        }
        public void StepInstructions(int count)
        {
            if(count < 0 || count > 1000000) throw new ArgumentOutOfRangeException("count");
            StepCycles(count * 6);
        }
        public void StepCycles(int count)
        {
            RequireConfiguration();
            if(count < 0 || count > 6000000) throw new ArgumentOutOfRangeException("count");
            for(int i = 0; i < count && !PowerOff; i++)
            {
                ExecutePhase();
                phase = (phase + 1) % 6;
                Cycles++;
            }
        }
        public string Inspect()
        {
            return String.Format(CultureInfo.InvariantCulture,
                "cycles={0} phase={1} ROM={2:X3} opcode={3:X3} PC={4:X2} PA={5:X1} PB={6:X1} A={7:X1} X={8:X1} Y={9:X1} S={10} R={11:X4} O={12:X4} CTL={13:X1} PDC={14} OFF={15}",
                Cycles, phase, romAddress, opcode, pc, pa, pb, a, x, y, status, r, o, ctlOutput, pdc, PowerOff ? 1 : 0);
        }
        public string SnapshotJson()
        {
            return "{\"cycles\":" + Cycles + ",\"phase\":" + phase + ",\"romAddress\":" + romAddress + ",\"opcode\":" + opcode + ",\"pc\":" + pc + ",\"page\":" + pa + ",\"a\":" + a + ",\"x\":" + x + ",\"y\":" + y + ",\"status\":" + status + ",\"r\":" + r + ",\"o\":" + o + ",\"ctl\":" + ctlOutput + ",\"pdc\":" + pdc + ",\"ram\":[" + String.Join(",", ram) + "]}";
        }
        public void SaveSnapshot(string path) { File.WriteAllText(path, SnapshotJson()); }
        private void RequireConfiguration()
        {
            if(program == null) throw new InvalidOperationException("Load a program plus instruction, microinstruction and output PLAs first.");
        }
        private static int RamIndex(int address) { return (address & 128) != 0 ? 128 | (address & 15) : address & 127; }
        private static int Reverse(int value, int bits)
        {
            int result = 0;
            for(int i = 0; i < bits; i++) result = (result << 1) | ((value >> i) & 1);
            return result;
        }
        public static int NextPc(int value)
        {
            if(value < 0 || value > 127) throw new ArgumentOutOfRangeException("value");
            int feedback = ((value << 1) & 64) == (value & 64) ? 1 : 0;
            if(value == 63) feedback = 1;
            else if(value == 127) feedback = 0;
            return ((value << 1) | feedback) & 127;
        }
        private bool Has(Micro operation) { return (micro & operation) != 0; }
        private bool Has(Fixed operation) { return (fixedOperation & operation) != 0; }
        private void Fetch()
        {
            opcode = program[romAddress];
            constant = Reverse(opcode & 15, 4);
            int instruction = instructionPla[opcode];
            fixedOperation = 0;
            if((opcode & 256) != 0) fixedOperation = (opcode & 128) != 0 ? Fixed.Call : Fixed.Branch;
            for(int i = 0; i < FixedLines.Length; i++)
                if((instruction & (128 << i)) != 0) fixedOperation |= FixedLines[i];
            int select = instruction & 63;
            int highOpcode = (opcode >> 8) & 1;
            if((instruction & 64) != 0 && ((highOpcode & branchLatch) ^ highOpcode) == 0) select = opcode & 63;
            int mask = microPla[Reverse(select, 6)] ^ 0x43fc3;
            micro = 0;
            for(int i = 0; i < MicroLines.Length; i++)
                if((mask & (1 << i)) != 0) micro |= MicroLines[i];
            if(Has(Micro.ResetR)) fixedOperation |= Fixed.ResetR;
            pc = NextPc(pc);
        }
        private void UpdatePins()
        {
            chipSelect = (r >> 12) & 1;
            if(chipSelect != 0)
            {
                ctlDirection = (r >> 11) & 1;
                if(ctlDirection != 0 && ctlOutput != a)
                {
                    ctlOutput = a;
                    Speech?.WriteCtl((uint)ctlOutput);
                    CtlChanged?.Invoke(ctlOutput);
                }
                int nextPdc = (r >> 10) & 1;
                if(pdc != nextPdc)
                {
                    pdc = nextPdc;
                    Speech?.SetPdc((uint)pdc);
                    PdcChanged?.Invoke(pdc);
                }
            }
            else if(outputLatch != outputPrevious)
            {
                o = outputPla[outputLatch];
                outputPrevious = outputLatch;
                OChanged?.Invoke(o);
            }
            if(r != previousR)
            {
                previousR = r;
                RChanged?.Invoke(r);
            }
        }
        private int ReadKeyboard()
        {
            if(chipSelect != 0) return ctlDirection != 0 ? ctlOutput : (int)(Speech?.ReadCtl() ?? 0) & 15;
            int value = (int)KeyboardInputs & 31;
            return (value & 16) != 0 ? 15 : value;
        }
        private void SetConstantBus()
        {
            int group = opcode & 0x1f8;
            if(group == 8) cki = ReadKeyboard();
            else if(group == 0x20 || group == 0xa0) cki = (1 << (constant >> 2)) ^ 15;
            else if((opcode & 0x140) == 0x40) cki = constant;
            else cki = 0;
        }
        private void ExecuteBranch()
        {
            if(Has(Fixed.Branch) && status != 0)
            {
                if(callLatch == 0) pa = pb;
                pc = opcode & 127;
            }
            if(Has(Fixed.Call) && status != 0)
            {
                int previousPage = pa;
                if(callLatch == 0) { callLatch = 1; sr = pc; pa = pb; }
                pb = previousPage;
                pc = opcode & 127;
            }
            if(Has(Fixed.Return))
            {
                if(callLatch != 0) { callLatch = 0; pc = sr; }
                addLatch = branchLatch = 0;
                pa = pb;
            }
        }
        private void ExecutePhase()
        {
            switch(phase)
            {
                case 0:
                    ExecuteBranch();
                    UpdatePins();
                    SetConstantBus();
                    ramIn = ReadRam(ramAddress);
                    damIn = ReadRam(ramAddress | 128);
                    p = n = carryIn = 0;
                    break;
                case 1:
                    romAddress = (pa << 7) | pc;
                    if(Has(Micro.FifteenToN)) n |= 15;
                    if(Has(Micro.AToN)) n |= a;
                    if(Has(Micro.NotAToN)) n |= (~a & 15);
                    if(Has(Micro.ConstantToN)) n |= cki;
                    if(Has(Micro.MemoryToN)) n |= ramIn;
                    if(Has(Micro.ConstantToP)) p |= cki;
                    if(Has(Micro.MemoryToP)) p |= ramIn;
                    if(Has(Micro.YToP)) p |= y;
                    if(Has(Micro.DamToP)) p |= damIn;
                    if(Has(Micro.NotDamToP)) p |= (~damIn & 15);
                    if(Has(Micro.CarryIn)) carryIn = 1;
                    if(Has(Micro.SampleSpecialStatus)) carryIn |= eac;
                    break;
                case 2: ExecuteAlu(); break;
                case 4:
                    if(Has(Micro.AluToA)) a = adder & 15;
                    if(Has(Micro.AluToY)) y = adder & 15;
                    Fetch();
                    ramAddress = (x << 4) | y;
                    break;
            }
        }
        private void ExecuteAlu()
        {
            adder = p + n + carryIn;
            int nextCarry = (adder >> 4) & 1;
            int nextStatus = 1;
            int ramOut = -1;
            if(Has(Micro.CarryToStatus)) nextStatus &= nextCarry;
            if(Has(Micro.Compare)) nextStatus &= n != p ? 1 : 0;
            if(Has(Micro.ConstantToMemory)) ramOut = cki;
            if(Has(Micro.EnableSpecialStatus))
            {
                eac = carryOut;
                if(addLatch != 0) eac |= nextCarry;
            }
            carryOut = nextCarry;
            if(Has(Micro.AToMemory) || (Has(Micro.ConditionalMemory) && eac == addLatch)) ramOut = a;
            if(Has(Fixed.SetBit)) ramOut = (ramOut < 0 ? ramIn : ramOut) | (cki ^ 15);
            if(Has(Fixed.ResetBit)) ramOut = (ramOut < 0 ? ramIn : ramOut) & cki;
            if(Has(Fixed.SetR)) r |= 1 << y;
            if(Has(Fixed.ResetR)) r &= ~(1 << y);
            if(Has(Fixed.TransferOutput))
            {
                if(status != 0) outputLow = a;
                else outputLatch = outputLow | ((a << 4) & 0x30);
            }
            if(Has(Fixed.LoadX)) x = constant;
            if(Has(Fixed.ComplementX)) x ^= 7;
            if(Has(Fixed.ComplementX8)) x ^= 8;
            if(Has(Fixed.LoadPage)) pb = constant;
            if(Has(Fixed.Off)) { PowerOff = true; timer.Enabled = false; }
            if(Has(Fixed.SetEndCarry)) eac = 1;
            if(Has(Fixed.ResetEndCarry)) eac = 0;
            if(Has(Fixed.SetAddLatch)) addLatch = 1;
            if(Has(Fixed.SetBranchLatch)) branchLatch = 1;
            if(Has(Fixed.ExchangeDam)) ramAddress |= 128;
            status = nextStatus;
            if(ramOut >= 0) WriteRam(ramAddress, ramOut & 15);
        }
        private readonly LimitTimer timer;
        private readonly int[] ram = new int[144];
        private int[] program, instructionPla, microPla, outputPla;
        private int a, x, y, pa, pb, pc, sr, eac, branchLatch, addLatch, status, callLatch;
        private int r, o, previousR, ctlOutput, ctlDirection, chipSelect, pdc;
        private int outputLatch, outputLow, outputPrevious;
        private int opcode, constant, phase, romAddress, ramAddress, ramIn, damIn, cki;
        private int p, n, carryIn, carryOut, adder;
        private Micro micro;
        private Fixed fixedOperation;
        [Flags] private enum Micro {
            FifteenToN=1, AToN=2, AluToA=4, AluToY=8, CarryToStatus=16, CarryIn=32,
            ConstantToMemory=64, ConstantToN=128, ConstantToP=256, MemoryToN=512,
            MemoryToP=1024, NotAToN=2048, Compare=4096, AToMemory=8192, YToP=32768,
            ConditionalMemory=65536, DamToP=131072, NotDamToP=262144,
            EnableSpecialStatus=524288, SampleSpecialStatus=1048576, ResetR=4194304, Unknown=8388608
        }
        [Flags] private enum Fixed {
            Branch=1, Call=2, ComplementX=16, ComplementX8=32, LoadPage=64,
            LoadX=128, ResetBit=256, Return=512, ResetR=1024, SetBit=2048,
            SetR=4096, TransferOutput=8192, Off=4194304, ResetEndCarry=8388608,
            SetAddLatch=16777216, SetBranchLatch=33554432, SetEndCarry=67108864, ExchangeDam=134217728
        }
        private static readonly Fixed[] FixedLines = {
            Fixed.LoadPage,Fixed.SetBranchLatch,Fixed.Off,Fixed.ResetBit,Fixed.SetAddLatch,
            Fixed.ExchangeDam,Fixed.ResetEndCarry,Fixed.SetR,Fixed.Return,Fixed.SetBit,
            Fixed.TransferOutput,Fixed.ComplementX8,Fixed.ComplementX,Fixed.LoadX,Fixed.SetEndCarry
        };
        private static readonly Micro[] MicroLines = {
            Micro.NotDamToP,Micro.DamToP,Micro.AluToY,Micro.AluToA,Micro.ConstantToMemory,
            Micro.EnableSpecialStatus,Micro.ConstantToP,Micro.YToP,Micro.MemoryToP,
            Micro.AToN,Micro.NotAToN,Micro.MemoryToN,Micro.FifteenToN,Micro.ConstantToN,
            Micro.Compare,Micro.CarryToStatus,Micro.SampleSpecialStatus,Micro.ConditionalMemory,
            Micro.CarryIn,Micro.AToMemory,Micro.ResetR,Micro.Unknown
        };
    }

    public static class BerkeleyPla
    {
        public static int[] Load(string path, int inputs, int outputs)
        {
            var rows = new List<string[]>();
            int declaredInputs = 0, declaredOutputs = 0, invert = 0;
            foreach(string raw in File.ReadAllLines(path))
            {
                string line = raw.Split('#')[0].Trim();
                if(line.Length == 0) continue;
                string[] parts = line.Split((char[])null, StringSplitOptions.RemoveEmptyEntries);
                if(parts[0] == ".i") declaredInputs = int.Parse(parts[1]);
                else if(parts[0] == ".o") declaredOutputs = int.Parse(parts[1]);
                else if(parts[0] == ".phase")
                {
                    if(parts[1].Length != outputs) throw new ArgumentException("PLA phase width mismatch.");
                    for(int bit = 0; bit < outputs; bit++) if(parts[1][bit] == '0') invert |= 1 << bit;
                }
                else if(parts[0].StartsWith(".")) continue;
                else
                {
                    if(parts.Length != 2 || parts[0].Length != inputs || parts[1].Length != outputs) throw new ArgumentException("Malformed PLA product term.");
                    rows.Add(parts);
                }
            }
            if(declaredInputs != inputs || declaredOutputs != outputs) throw new ArgumentException("Unexpected PLA geometry.");
            var result = new int[1 << inputs];
            for(int input = 0; input < result.Length; input++)
            {
                int output = 0;
                foreach(string[] row in rows)
                {
                    bool matches = true;
                    for(int bit = 0; bit < inputs; bit++)
                    {
                        char value = row[0][bit];
                        if(value == '~' || (value == '0' && (input & (1 << bit)) != 0) || (value == '1' && (input & (1 << bit)) == 0)) matches = false;
                        if(value != '0' && value != '1' && value != '-' && value != '~') throw new ArgumentException("Unsupported PLA input symbol.");
                    }
                    if(matches)
                        for(int bit = 0; bit < outputs; bit++) if(row[1][bit] == '1') output |= 1 << bit;
                }
                result[input] = output ^ invert;
            }
            return result;
        }
    }
}

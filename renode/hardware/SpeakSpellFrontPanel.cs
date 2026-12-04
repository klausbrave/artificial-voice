// SPDX-License-Identifier: GPL-3.0-only
// The 1978 US row, grid and plate connections follow MAME's snspell driver.
using System;
using Antmicro.Renode.Core;
using Antmicro.Renode.Peripherals.Bus;
using Antmicro.Renode.Peripherals.CPU;
using Antmicro.Renode.Peripherals.Memory;

namespace Antmicro.Renode.Peripherals.Miscellaneous
{
    public sealed class SpeakSpellFrontPanel : IDoubleWordPeripheral, IKnownSize
    {
        public SpeakSpellFrontPanel(Tms0270Controller controller, Tms6100Bus vsm)
        {
            this.controller = controller;
            this.vsm = vsm;
            controller.RChanged += _ => UpdateKeyboard();
        }

        public void SetKey(int row, int column, bool down)
        {
            if(row < 0 || row >= rows.Length || column < 0 || column > 4)
                throw new ArgumentOutOfRangeException("Key outside the nine by five scan matrix");
            int mask = 1 << column;
            rows[row] = down ? rows[row] | mask : rows[row] & ~mask;
            UpdateKeyboard();
        }
        public void Reset()
        {
            Array.Clear(rows, 0, rows.Length);
            UpdateKeyboard();
        }
        private void UpdateKeyboard()
        {
            int value = rows[8]; // The VSS row is always selected.
            for(int i = 0; i < 8; i++)
                if((controller.R & (1u << i)) != 0) value |= rows[i];
            controller.KeyboardInputs = (uint)value;
        }

        public string SnapshotJson(int firstSample)
        {
            return "{\"controller\":" + controller.SnapshotJson() +
                ",\"speech\":" + controller.Speech.SnapshotJson(firstSample) +
                ",\"vsm\":" + vsm.SnapshotJson() +
                ",\"keyboard\":" + controller.KeyboardInputs +
                ",\"rows\":[" + String.Join(",", rows) + "]" +
                ",\"grids\":" + (controller.R & 255) +
                ",\"plates\":" + controller.O +
                ",\"filament\":" + ((controller.R & 0x8000) != 0 ? "true" : "false") + "}";
        }
        public long Size { get { return 0x10; } }
        public uint ReadDoubleWord(long offset)
        {
            switch(offset)
            {
                case 0: return controller.KeyboardInputs;
                case 4: return controller.R & 255;
                case 8: return controller.O;
                case 12: return (controller.R >> 15) & 1;
                default: throw new ArgumentOutOfRangeException("offset");
            }
        }
        public void WriteDoubleWord(long offset, uint value) { throw new ArgumentException("Use SetKey to operate a contact."); }
        private readonly Tms0270Controller controller;
        private readonly Tms6100Bus vsm;
        private readonly int[] rows = new int[9];
    }
}

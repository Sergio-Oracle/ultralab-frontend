/**
 * Un vrai Linux (noyau 6.8, Buildroot, 32 bits) qui démarre dans le navigateur grâce à v86,
 * un émulateur de PC x86 en WebAssembly (BSD-2). Chargé à la demande : le noyau pèse 10 Mo.
 */
export interface LinuxVM {
  send(text: string): void;
  destroy(): void;
}

interface V86Instance {
  add_listener(event: string, fn: (b: number) => void): void;
  serial0_send(s: string): void;
  destroy(): void;
}

export async function bootLinux(onByte: (b: number) => void): Promise<LinuxVM> {
  const url = "/v86/libv86.mjs";
  const mod = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as { V86: new (cfg: object) => V86Instance };
  const emu = new mod.V86({
    wasm_path: "/v86/v86.wasm",
    memory_size: 96 * 1024 * 1024,
    vga_memory_size: 2 * 1024 * 1024,
    bios: { url: "/v86/seabios.bin" },
    vga_bios: { url: "/v86/vgabios.bin" },
    bzimage: { url: "/v86/linux.bin" },
    cmdline: "console=ttyS0 tsc=reliable mitigations=off random.trust_cpu=on",
    autostart: true,
    disable_keyboard: true,
    disable_mouse: true,
    disable_speaker: true,
  });
  emu.add_listener("serial0-output-byte", onByte);
  return { send: (t) => emu.serial0_send(t), destroy: () => emu.destroy() };
}

// Files, texts and the clock.
#pragma once
#include "records/basics.h"

extern "C" {
  void file_name_validation(char *path, const char *name);
  void no_file_message();
  void reset_global_palettes_4a3200();
  u32 read_file_to_mem(const char *path, void *memory, i32 most, i32 *length);

  // Texts have 2 bytes for each letter
  i32 _swprintf(wchar_t *text, const wchar_t *format, ...);
  wchar_t *_wcscpy(wchar_t *to, const wchar_t *from);
}

/** The clock of Windows, in milliseconds. In the emulator it is called through the program's own import table. */
#ifdef __wasm__
extern "C" u32 timeGetTime();
#else
inline u32 timeGetTime() {
  using Clock = u32(__attribute__((stdcall)) *)();
  return (*reinterpret_cast<Clock *>(0xd0c8f4))();
}
#endif

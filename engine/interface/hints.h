#pragma once
#include "records/basics.h"

extern "C" {
  /** A tab once per campaign, or a tooltip at a place every time. */
  void show_hint(u32 flag, i32 text);
}

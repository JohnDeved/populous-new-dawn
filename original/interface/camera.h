#pragma once
#include "../records/view.h"

extern "C" {
  /** Turn it now, and keep a share of 256 of the speed for the next frames. */
  void turn_camera(i32 angle, i32 kept);
}

#include "demo.h"

// 004b4020
/* Apply one record of the camera file. The original knows ten more kinds, such as a flight. The files
   have only this one, for each turn */
void apply_demo_camera_record(void)
{
  struct { uint16_t x, y; int16_t zoom; uint16_t angle; } place;
  DWORD done;
  enum { PLACE = 10 };

  if (demo_next_camera.size && read_file(demo_camera_file, &place, demo_next_camera.size, &done)) {
    demo_next_camera.turn = LAST;
    return;
  }
  if (demo_next_camera.kind != PLACE) return;
  demo_camera.x = place.x;
  demo_camera.y = place.y;
  demo_camera.zoom = place.zoom;
  demo_camera.angle = place.angle;
  demo_camera.moves = demo_next_camera.extra;
}

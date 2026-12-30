#include "../original.h"

// 00429a00
/* The seats around a Preacher: three circles with 8, 16 and 24 places */

void create_sermon_seats(void)

{
  struct __attribute__((packed)) { int x; int y; } frame;
  short *seat;
  int circle;
  int index;

  seat = sermon_seats;
  for (circle = 1; circle < 4; circle = circle + 1) {
    for (index = 0; index < circle * 8; index = index + 1) {
      circle_point(circle * 0x100,circle * 8,index,&frame.x,&frame.y);
      seat[0] = (short)frame.x;
      seat[1] = (short)frame.y;
      seat = seat + 2;
    }
  }
  return;
}

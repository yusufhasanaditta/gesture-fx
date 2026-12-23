/**
 * Decides when the camera sees an empty room, so a picture of it can be trusted.
 *
 * update() is called once per segmentation mask and returns:
 *   'capture' - the room just became reliably empty: save this frame now
 *   'refresh' - still empty: the frame saved at the previous refresh is safe to use, take a new one
 *   null      - nothing to do
 *
 * Refreshes are applied one step late on purpose. If you are just walking back in,
 * the newest frame may already show your arm; the previous one cannot.
 */
export function createRoomWatcher({ emptyBelow = 0.006, steps = 10 } = {}) {
  let empty = 0;
  let coverage = 1, hands = 0;
  let typical = 0; // how much of the picture you normally fill

  return {
    update(cov, handCount = 0) {
      coverage = cov;
      hands = handCount;
      if (cov > 0.05 && cov > typical * 0.5) typical = typical ? typical * 0.95 + cov * 0.05 : cov;
      empty = cov < emptyBelow && handCount === 0 ? empty + 1 : 0;
      if (empty === steps) return 'capture';
      if (empty > steps && empty % steps === 0) return 'refresh';
      return null;
    },
    /** Looser check for the manual button: furniture is sometimes mistaken for a bit of person. */
    looksEmpty() {
      return hands === 0 && coverage < Math.max(0.03, typical * 0.25);
    },
  };
}

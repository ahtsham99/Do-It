import type { TestInstance } from 'test-renderer';

/** How far the finger is from where it landed: down, or right and down. */
type Stop = number | [right: number, down: number];

/**
 * For tests: a finger that lands on `target`, moves to each of `stops` (100 ms apart) and lets go.
 * Goes by React Native's rules on iPhone: the innermost view that wants the finger as it lands gets it, and if
 * none does, the Modal around it takes it. From then on only the views around the one that has it are asked.
 */
export function drag(target: TestInstance, stops: Stop[]) {
  const around = (n: TestInstance | null): TestInstance[] => (n ? [n, ...around(n.parent)] : []);
  const at = { touchActive: true, startPageX: 200, startPageY: 300, currentPageX: 200, currentPageY: 300, previousPageX: 200, previousPageY: 300, startTimeStamp: 1, currentTimeStamp: 1, previousTimeStamp: 1 };
  const event = { nativeEvent: { touches: [at] }, touchHistory: { touchBank: [at], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 1 } };
  const call = (n: TestInstance | undefined, name: string) => n?.props[name]?.(event);
  const ask = (path: TestInstance[], name: string) => [...path].reverse().find((n) => call(n, `${name}Capture`) === true) ?? path.find((n) => call(n, name) === true);

  let has = ask(around(target), 'onStartShouldSetResponder') ?? around(target).find((n) => n.type === 'Modal');
  for (const stop of stops) {
    const [right, down] = typeof stop === 'number' ? [0, stop] : stop;
    Object.assign(at, { previousPageX: at.currentPageX, previousPageY: at.currentPageY, currentPageX: 200 + right, currentPageY: 300 + down });
    Object.assign(at, { previousTimeStamp: at.currentTimeStamp, currentTimeStamp: at.currentTimeStamp + 100 });
    event.touchHistory.mostRecentTimeStamp = at.currentTimeStamp;
    const wants = ask(has ? around(has.parent) : around(target), 'onMoveShouldSetResponder');
    if (wants) {
      call(wants, 'onResponderGrant');
      if (call(has, 'onResponderTerminationRequest') === false) call(wants, 'onResponderReject');
      else {
        call(has, 'onResponderTerminate');
        has = wants;
      }
    }
    call(has, 'onResponderMove');
  }
  call(has, 'onResponderRelease');
}

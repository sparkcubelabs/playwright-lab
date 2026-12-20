import {createRequire} from 'node:module';
import {resolve} from 'node:path';

const {z} = createRequire(resolve('apps/backend/package.json'))('zod');
const text = max => z.string().regex(/\S/u).refine(value => [...value].length <= max);
const action = kind => z.strictObject({kind:z.literal(kind)});
export const requests = {
 login:z.strictObject({login:text(80), password:z.string().refine(value=>value.length>0 && [...value].length<=256)}),
 createRelease:z.strictObject({build:text(100),title:text(160)}),
 reportDefect:z.strictObject({title:text(160),blocking:z.boolean(),severity:text(32)}),
 changeDefect:z.discriminatedUnion('kind',[
  action('claim'),action('verify'),action('reject'),action('reopen'),
  z.strictObject({kind:z.literal('submit'),reference:text(200)})
 ]),
 recordCheck:z.strictObject({result:z.enum(['pending','passed','failed'])}),
 putDecision:z.discriminatedUnion('kind',[
  action('approve'),z.strictObject({kind:z.literal('revoke'),reason:text(500)})
 ]),
};
export const filters=z.strictObject({
 q:text(160).optional(),
 status:z.enum(['blocked','readyForReview','approved']).optional()
});

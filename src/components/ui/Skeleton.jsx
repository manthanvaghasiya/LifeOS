import React from 'react';

const Skeleton = ({ className = '' }) => {
  return (
    <div className={`bg-subtle animate-pulse rounded-xl ${className}`} />
  );
};

export default Skeleton;
